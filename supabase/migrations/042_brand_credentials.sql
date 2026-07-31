-- ============================================================
-- 042_brand_credentials.sql
--
-- Per-brand credential storage: the hosting logins, registrar
-- accounts and analytics access an agency is handed during
-- onboarding. The workflow already asks for these — 031's Onboarding
-- checklist has "Collect access credentials" — and until now they
-- lived in email threads and chat messages, which is worse than any
-- encrypted store.
--
-- WHAT THIS IS, AND IS NOT
--   Secrets are encrypted at rest with AES-256-GCM before they reach
--   this table (src/lib/credentials/crypto.ts), under a key held in
--   the environment. This is NOT a zero-knowledge vault: the server
--   can decrypt, so anyone holding both database access and the
--   environment key can read every secret. That is the same trust
--   level the OAuth tokens in email_accounts already carry, and it is
--   a deliberate, documented choice — not an oversight. A team
--   needing "not even the server can read it" wants 1Password or
--   Bitwarden, not this.
--
-- BRAND SCOPE IS MANDATORY
--   brand_id is NOT NULL, unlike knowledge_base_documents where a
--   NULL means "applies to every brand". There is no agency-wide
--   shelf for credentials: a login belongs to exactly one client, and
--   a nullable column here would quietly make one readable in work
--   for all of them. 032's permissive default is right for knowledge
--   and wrong for secrets.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS brand_credentials (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  brand_id         UUID NOT NULL REFERENCES brands(id) ON DELETE CASCADE,

  label            TEXT NOT NULL,
  category         TEXT NOT NULL DEFAULT 'other',
  username         TEXT,
  -- AES-256-GCM, base64 of iv+tag+ciphertext. Never a plaintext secret.
  secret_encrypted TEXT NOT NULL,
  url              TEXT,
  notes            TEXT,

  created_by       UUID NOT NULL REFERENCES auth.users(id),
  -- Who last revealed it, for the "should we rotate this?" conversation.
  last_viewed_by   UUID REFERENCES auth.users(id),
  last_viewed_at   TIMESTAMPTZ,

  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT brand_credentials_category_check CHECK (
    category IN ('hosting', 'domain', 'analytics', 'social', 'email', 'cms', 'advertising', 'other')
  ),
  CONSTRAINT brand_credentials_label_check CHECK (length(btrim(label)) > 0)
);

CREATE INDEX IF NOT EXISTS idx_brand_credentials_brand
  ON brand_credentials(brand_id);
CREATE INDEX IF NOT EXISTS idx_brand_credentials_org
  ON brand_credentials(organization_id);

CREATE TRIGGER set_updated_at BEFORE UPDATE ON brand_credentials
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

COMMENT ON TABLE brand_credentials IS
  'Client access credentials, encrypted at rest. Server-decryptable by design — see 042 header. Must never be embedded or fed to AI context.';
COMMENT ON COLUMN brand_credentials.secret_encrypted IS
  'AES-256-GCM ciphertext (base64 iv+tag+ciphertext). Decrypted only by an explicit, audited reveal.';

ALTER TABLE brand_credentials ENABLE ROW LEVEL SECURITY;

-- Manager and above only, for every operation. Deliberately stricter than
-- most tables here, which let any org member read: a client's hosting login
-- is not general team reference material, and the roles below manager
-- (creator, developer, viewer, client) have no reason to hold one.
DROP POLICY IF EXISTS "Managers can view brand credentials" ON brand_credentials;
CREATE POLICY "Managers can view brand credentials"
  ON brand_credentials FOR SELECT
  TO authenticated
  USING (organization_id = public.org_id() AND public.has_role('manager'));

DROP POLICY IF EXISTS "Managers can insert brand credentials" ON brand_credentials;
CREATE POLICY "Managers can insert brand credentials"
  ON brand_credentials FOR INSERT
  TO authenticated
  WITH CHECK (organization_id = public.org_id() AND public.has_role('manager'));

DROP POLICY IF EXISTS "Managers can update brand credentials" ON brand_credentials;
CREATE POLICY "Managers can update brand credentials"
  ON brand_credentials FOR UPDATE
  TO authenticated
  USING (organization_id = public.org_id() AND public.has_role('manager'));

DROP POLICY IF EXISTS "Admins can delete brand credentials" ON brand_credentials;
CREATE POLICY "Admins can delete brand credentials"
  ON brand_credentials FOR DELETE
  TO authenticated
  USING (organization_id = public.org_id() AND public.has_role('admin'));

INSERT INTO schema_versions (version) VALUES ('042') ON CONFLICT DO NOTHING;

COMMIT;
