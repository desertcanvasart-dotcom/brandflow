-- ============================================================
-- 048_api_key_scopes.sql
--
-- Gives an API key a list of things it may do.
--
-- WHY
--   api_keys (020) has had a Settings UI since it was added, but
--   nothing in the API layer ever accepted a key. The agent routes
--   (src/app/api/agent/v1) are the first consumer, and a key that can
--   do everything is the wrong default for a credential that lives in
--   an external agent's configuration. Scopes say what each key is for.
--
-- SCOPES
--   content:read   read a brand's content items
--   content:write  propose content (batch create, edit while in review)
--   brand:read     read brands and their strategy context
--   kb:read        knowledge-base passages inside that context
--   The CHECK pins the vocabulary, so a typo stored by any path is
--   refused rather than silently granting nothing. Adding a scope is a
--   new migration that widens the CHECK.
--
-- EXISTING KEYS
--   Take the default empty array and are therefore refused by every
--   agent route (src/lib/agent-auth.ts). Nothing granted access before
--   this migration gains any by it. Production had no keys when this
--   was written.
--
-- RLS
--   Unchanged: admins of the owning org read, create and update their
--   own keys (020). The agent routes look keys up with the service role,
--   by hash, and the key row's organization_id becomes the tenant.
-- ============================================================

BEGIN;

ALTER TABLE api_keys
  ADD COLUMN IF NOT EXISTS scopes TEXT[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN api_keys.scopes IS
  'What the key may do: content:read, content:write, brand:read, kb:read. Empty = refused by the agent API.';

ALTER TABLE api_keys DROP CONSTRAINT IF EXISTS api_keys_scopes_known;
ALTER TABLE api_keys
  ADD CONSTRAINT api_keys_scopes_known
  CHECK (scopes <@ ARRAY['content:read', 'content:write', 'brand:read', 'kb:read']::text[]);

INSERT INTO schema_versions (version) VALUES ('048') ON CONFLICT DO NOTHING;

COMMIT;
