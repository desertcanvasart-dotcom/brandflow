-- ============================================================
-- 037_tenant_sending_domains.sql
--
-- Lets an agency send its mail from its own domain once it has
-- proved control of that domain.
--
-- Inert on its own: nothing reads this table yet. sendEmail() keeps
-- using the platform address until the resolver and call sites land.
-- An org with no row here behaves exactly as before, which is also the
-- permanent behaviour for any agency that never configures a domain.
--
-- See docs/SPEC-tenant-sending-domains.md.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS organization_sending_domains (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id   UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,

  domain            TEXT NOT NULL,
  from_local_part   TEXT NOT NULL DEFAULT 'noreply',
  from_display_name TEXT,

  -- Resend owns verification. We store its id and echo its status rather
  -- than maintaining a parallel state machine that can disagree with it.
  resend_domain_id  TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'not_started',

  -- The DNS records Resend returned, cached so the setup screen can show
  -- them without a round trip and a half-finished setup can be resumed
  -- days later.
  dns_records       JSONB NOT NULL DEFAULT '[]',

  last_checked_at   TIMESTAMPTZ,
  verified_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- Mirrors Resend's DomainStatus union exactly.
  CONSTRAINT organization_sending_domains_status_check CHECK (
    status IN ('not_started', 'pending', 'verified', 'failed', 'temporary_failure')
  ),

  -- Guards the From header we build from these two parts. A stray space
  -- or angle bracket here produces a malformed RFC 5322 address, which
  -- Resend rejects with 422 and which reads as "email is broken".
  CONSTRAINT organization_sending_domains_local_part_check CHECK (
    from_local_part ~ '^[A-Za-z0-9._%+-]+$'
  ),
  CONSTRAINT organization_sending_domains_domain_check CHECK (
    domain ~ '^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$'
  ),
  -- Written without regex escapes on purpose: whether a bracket expression
  -- interprets \n as a newline varies by regex flavour, and a constraint that
  -- silently matches nothing is worse than none at all.
  CONSTRAINT organization_sending_domains_display_name_check CHECK (
    from_display_name IS NULL OR (
      from_display_name !~ '[<>"]'
      AND from_display_name NOT LIKE E'%\n%'
      AND from_display_name NOT LIKE E'%\r%'
    )
  )
);

-- One domain per org for now. Dropping a unique index later is trivial;
-- adding one after duplicate rows exist is not.
CREATE UNIQUE INDEX IF NOT EXISTS idx_org_sending_domain_one_per_org
  ON organization_sending_domains(organization_id);

-- A domain may only be claimed by one org. Without this, two tenants can
-- both "verify" the same domain and the resolver picks arbitrarily.
CREATE UNIQUE INDEX IF NOT EXISTS idx_org_sending_domain_unique
  ON organization_sending_domains(lower(domain));

-- Drives the daily re-check sweep, which walks verified rows too: a tenant
-- can delete the DNS records after the fact, and we want to notice before
-- Resend starts rejecting their mail.
CREATE INDEX IF NOT EXISTS idx_org_sending_domain_recheck
  ON organization_sending_domains(last_checked_at NULLS FIRST);

COMMENT ON TABLE organization_sending_domains IS
  'Per-tenant white-label sending. Absent row or non-verified status means the platform address is used.';
COMMENT ON COLUMN organization_sending_domains.status IS
  'Echoes Resend''s DomainStatus. Only ''verified'' causes a tenant address to be used.';
COMMENT ON COLUMN organization_sending_domains.dns_records IS
  'Cached from Resend at creation, for display on the setup screen.';

CREATE TRIGGER set_updated_at BEFORE UPDATE ON organization_sending_domains
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE organization_sending_domains ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can view their org sending domain"
  ON organization_sending_domains FOR SELECT
  USING (organization_id = public.org_id());

-- Writes are admin-only: adding a sending domain changes who the agency
-- appears to be, which is not a member-level decision.
CREATE POLICY "Admins can insert their org sending domain"
  ON organization_sending_domains FOR INSERT
  WITH CHECK (organization_id = public.org_id() AND public.has_role('admin'));

CREATE POLICY "Admins can update their org sending domain"
  ON organization_sending_domains FOR UPDATE
  USING (organization_id = public.org_id() AND public.has_role('admin'));

CREATE POLICY "Admins can delete their org sending domain"
  ON organization_sending_domains FOR DELETE
  USING (organization_id = public.org_id() AND public.has_role('admin'));

COMMIT;
