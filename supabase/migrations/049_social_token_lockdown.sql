-- ============================================================
-- 049_social_token_lockdown.sql
--
-- Social OAuth tokens become readable by the service role only.
--
-- THE PROBLEM
--   029 describes social_connections as "org members can read, admins
--   can write". Its policies check only the organization. So any member,
--   viewers included, could use their own session against the REST API to
--   read access_token, refresh_token and page_access_token and then post
--   to a client's account outside the app. They could also insert, edit
--   or delete connections. The app stripped tokens from its own
--   responses, which does nothing for a direct request.
--
-- THE FIX
--   Column grants, because RLS chooses rows, not columns. Signed-in users
--   keep SELECT on everything except the three tokens; RLS still limits
--   them to their own org. All writes go through the service role, in
--   server code that checks the caller is an admin and owns the brand
--   (src/lib/social/connect-auth.ts, social.disconnect).
--
--   A column added later is NOT readable until it is granted here, which
--   is the safe default for this table. CONNECTION_COLUMNS in
--   src/trpc/routers/social.ts must list the same columns.
-- ============================================================

BEGIN;

REVOKE ALL ON public.social_connections FROM anon, authenticated;

GRANT SELECT (
  id, organization_id, brand_id, platform, token_expires_at,
  platform_user_id, platform_user_name, platform_page_id,
  platform_page_name, platform_page_url, scopes, connected_by,
  metadata, is_active, created_at, updated_at
) ON public.social_connections TO authenticated;

DROP POLICY IF EXISTS social_connections_insert ON social_connections;
DROP POLICY IF EXISTS social_connections_update ON social_connections;
DROP POLICY IF EXISTS social_connections_delete ON social_connections;

INSERT INTO schema_versions (version) VALUES ('049') ON CONFLICT DO NOTHING;

COMMIT;
