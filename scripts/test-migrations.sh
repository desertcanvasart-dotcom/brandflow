#!/usr/bin/env bash
# ============================================================
# Migration & RLS harness
#
# Applies the ENTIRE migration chain (001 -> current) to a fresh
# PostgreSQL 17 with a minimal Supabase shim, interleaving fixture
# data so backfills run against realistic pre-existing rows, then
# runs every assertion file in tests/sql/checks/.
#
# WHY: this codebase's real risk surface is RLS and tenant
# isolation (033, 044, 045, 046 were all policy work). A wrong
# policy is a silent cross-tenant leak, not a type error — nothing
# but a database test can catch it. The pattern is generalized from
# scripts/test_website_build_workflow_isolation.sh, which pins
# migration 031 specifically.
#
# LAYOUT
#   tests/sql/fixtures/NNN_*.sql  applied immediately BEFORE
#                                 migration NNN — this is how a
#                                 backfill gets data to backfill.
#   tests/sql/checks/*.sql        applied after the full chain, in
#                                 filename order. Assertions RAISE
#                                 EXCEPTION on failure; expected
#                                 errors are trapped in DO blocks.
#
# RUN
#   Local:  bash scripts/test-migrations.sh
#           Boots a throwaway cluster; needs postgresql@17 + pgvector
#           (brew install postgresql@17 pgvector && brew link pgvector).
#   CI:     TEST_DATABASE_URL=postgresql://... bash scripts/test-migrations.sh
#           Points at a dedicated, EMPTY database (the
#           pgvector/pgvector:pg17 service container). The database
#           is treated as disposable.
#
# EXIT: 0 pass, 1 fail, 2 environment missing (skip).
# ============================================================
set -euo pipefail
export LC_ALL=C LANG=C TZ=UTC

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MIG="$REPO_ROOT/supabase/migrations"
FIXTURES="$REPO_ROOT/tests/sql/fixtures"
CHECKS="$REPO_ROOT/tests/sql/checks"

fail() { echo "FAIL: $*" >&2; exit 1; }
note() { echo "== $* =="; }

# ─────────────────────────────────────────────────────────────
# Static checks — no database needed, so they always run.
# ─────────────────────────────────────────────────────────────
note "Static migration checks"

# Unique 3-digit prefixes. A duplicate number means two migrations
# fight over one schema_versions row and apply-order is ambiguous.
DUPES=$(ls "$MIG" | grep -E '^[0-9]{3}_' | cut -c1-3 | sort | uniq -d)
[ -z "$DUPES" ] || fail "duplicate migration numbers: $DUPES"

MAX_MIG=$(ls "$MIG" | grep -E '^[0-9]{3}_' | cut -c1-3 | sort | tail -1)
echo "PASS: prefixes unique, newest migration is $MAX_MIG"

# Every migration from 039 on must record itself in schema_versions
# (the convention 039 establishes). A migration that forgets breaks
# the deploy gate silently.
MISSING_INSERT=""
for f in "$MIG"/*.sql; do
  n=$(basename "$f" | cut -c1-3)
  [ "$n" \< "039" ] && continue
  # Two greps, not one: 039's own insert is a multi-line VALUES
  # backfill, so the number is never on the INSERT line.
  { grep -q "INSERT INTO schema_versions" "$f" && grep -q "'$n'" "$f"; } \
    || MISSING_INSERT="$MISSING_INSERT $n"
done
[ -z "$MISSING_INSERT" ] || fail "migrations missing their schema_versions self-insert:$MISSING_INSERT"
echo "PASS: every migration >= 039 records itself in schema_versions"

# REQUIRED_SCHEMA_VERSION must name a migration that exists. Ahead of
# the repo is always wrong (the app would demand a schema no migration
# provides). Behind is allowed by convention — 045 legitimately shipped
# without a bump — so lag only warns.
REQ=$(grep -Eo "REQUIRED_SCHEMA_VERSION = '[0-9]{3}'" "$REPO_ROOT/src/lib/schema-version.ts" | grep -Eo "[0-9]{3}")
[ -n "$REQ" ] || fail "could not parse REQUIRED_SCHEMA_VERSION from src/lib/schema-version.ts"
ls "$MIG" | grep -q "^${REQ}_" || fail "REQUIRED_SCHEMA_VERSION=$REQ has no matching migration file"
if [ "$REQ" \> "$MAX_MIG" ]; then
  fail "REQUIRED_SCHEMA_VERSION=$REQ is ahead of newest migration $MAX_MIG"
elif [ "$REQ" != "$MAX_MIG" ]; then
  # ::warning renders as an annotation on GitHub; plain text locally.
  echo "::warning::REQUIRED_SCHEMA_VERSION=$REQ lags newest migration $MAX_MIG — fine only if no code reads the new columns"
fi
echo "PASS: REQUIRED_SCHEMA_VERSION=$REQ resolves to a real migration"

# ─────────────────────────────────────────────────────────────
# Database — CI service container or throwaway local cluster.
# ─────────────────────────────────────────────────────────────
if [ -n "${TEST_DATABASE_URL:-}" ]; then
  note "Using TEST_DATABASE_URL"
  DB=("$TEST_DATABASE_URL")
else
  note "Booting throwaway PostgreSQL 17 cluster"
  if ! command -v postgres >/dev/null 2>&1; then
    for c in /opt/homebrew/opt/postgresql@17/bin /usr/local/opt/postgresql@17/bin \
             /usr/lib/postgresql/17/bin /opt/homebrew/opt/postgresql/bin; do
      [ -x "$c/postgres" ] && export PATH="$c:$PATH" && break
    done
  fi
  command -v postgres >/dev/null 2>&1 \
    || { echo "SKIP: PostgreSQL 17 server binary not found (brew install postgresql@17)"; exit 2; }

  WORK="$(mktemp -d)"; PGDATA="$WORK/pgdata"; PORT="${PGPORT_TEST:-5460}"
  cleanup() { pg_ctl -D "$PGDATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
  trap cleanup EXIT
  initdb -D "$PGDATA" -U postgres --auth=trust --locale=C >/dev/null 2>&1
  pg_ctl -D "$PGDATA" -o "-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=$WORK" \
    -l "$WORK/pg.log" -w start >/dev/null
  export PGHOST="$WORK" PGPORT="$PORT" PGUSER=postgres
  createdb migtest
  DB=(-d migtest)
fi

# NOTICEs from idempotent DROP IF EXISTS guards are expected noise;
# warnings and up still print.
export PGOPTIONS="-c client_min_messages=warning"
pg() { psql -v ON_ERROR_STOP=1 -X -q "${DB[@]}" "$@"; }

# Connectivity first, loudly — so a dead server doesn't masquerade
# as a missing extension.
pg -c 'SELECT 1' >/dev/null || fail "cannot connect to the test database"

# vector is the one extension not in contrib; probe it before
# blaming a migration for the failure.
pg -c 'CREATE EXTENSION IF NOT EXISTS vector' 2>/dev/null \
  || { echo "SKIP: pgvector unavailable in this server (brew install pgvector && brew link pgvector)"; exit 2; }

# ─────────────────────────────────────────────────────────────
# Supabase shim — the pieces hosted Supabase provides that a bare
# cluster does not. Kept minimal: RLS behavior must come from the
# migrations themselves, never from here.
# ─────────────────────────────────────────────────────────────
note "Applying Supabase shim"
pg <<'SQL'
DO $$ BEGIN CREATE ROLE anon NOLOGIN;                EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE authenticated NOLOGIN;       EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE service_role NOLOGIN BYPASSRLS; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE ROLE supabase_auth_admin NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS vector;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
  id                 UUID PRIMARY KEY,
  aud                VARCHAR(255),
  role               VARCHAR(255),
  email              VARCHAR(255),
  encrypted_password VARCHAR(255),
  email_confirmed_at TIMESTAMPTZ,
  last_sign_in_at    TIMESTAMPTZ,
  raw_app_meta_data  JSONB DEFAULT '{}',
  raw_user_meta_data JSONB DEFAULT '{}',
  is_super_admin     BOOLEAN,
  phone              TEXT,
  banned_until       TIMESTAMPTZ,
  deleted_at         TIMESTAMPTZ,
  created_at         TIMESTAMPTZ DEFAULT NOW(),
  updated_at         TIMESTAMPTZ DEFAULT NOW()
);

-- Mirrors Supabase: uid()/jwt() read the request claims PostgREST
-- sets. Tests impersonate by set_config('request.jwt.claims', ...).
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
  $f$ SELECT coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb, '{}'::jsonb) $f$;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $f$ SELECT (auth.jwt()->>'sub')::uuid $f$;

GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO anon, authenticated, service_role;

-- Unguarded ALTER PUBLICATION statements in 008/023/024/025/026/043
-- need the publication to exist, as it does on hosted Supabase.
DO $$ BEGIN CREATE PUBLICATION supabase_realtime; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
SQL

# ─────────────────────────────────────────────────────────────
# Apply the chain, interleaving fixtures.
# ─────────────────────────────────────────────────────────────
note "Applying migrations 001 -> $MAX_MIG"
for f in $(ls "$MIG"/*.sql | sort); do
  n=$(basename "$f" | cut -c1-3)
  if [ -d "$FIXTURES" ]; then
    for fx in "$FIXTURES/$n"_*.sql; do
      [ -e "$fx" ] || continue
      echo "   fixture: $(basename "$fx")"
      pg -f "$fx" >/dev/null
    done
  fi
  echo "   migrate: $(basename "$f")"
  pg -f "$f" >/dev/null
done

# ─────────────────────────────────────────────────────────────
# Chain-wide invariants.
# ─────────────────────────────────────────────────────────────
note "Chain invariants"

GOT_MAX=$(pg -tAc "SELECT max(version) FROM schema_versions")
[ "$GOT_MAX" = "$MAX_MIG" ] || fail "schema_versions max is '$GOT_MAX', newest migration is '$MAX_MIG'"
echo "PASS: schema_versions reached $GOT_MAX"

# A policy on a table with RLS disabled is dead code that reads as
# protection. (RLS without policies is fine — that's deny-all.)
BAD_RLS=$(pg -tAc "
  SELECT string_agg(DISTINCT p.tablename, ', ')
  FROM pg_policies p JOIN pg_tables t
    ON t.schemaname = p.schemaname AND t.tablename = p.tablename
  WHERE p.schemaname = 'public' AND NOT t.rowsecurity")
[ -z "$BAD_RLS" ] || fail "tables with policies but RLS disabled: $BAD_RLS"
echo "PASS: every table with policies has RLS enabled"

# ─────────────────────────────────────────────────────────────
# Assertion files.
# ─────────────────────────────────────────────────────────────
if [ -d "$CHECKS" ]; then
  note "Running checks"
  for c in $(ls "$CHECKS"/*.sql 2>/dev/null | sort); do
    echo "   check: $(basename "$c")"
    pg -f "$c"
  done
fi

echo
echo "ALL PASS"
