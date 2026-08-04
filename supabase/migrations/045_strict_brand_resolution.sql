-- ============================================================
-- 045_strict_brand_resolution.sql
--
-- Unresolvable no longer means agency-visible.
--
-- THE PROBLEM
--   resolve_embedding_brand (032) returns NULL both for rows that
--   are genuinely agency-scope AND for anything it cannot resolve:
--   an unknown source_type (its ELSE branch) or a source row that
--   does not exist. NULL brand_id is readable by EVERY brand, so
--   both failure states silently became cross-brand knowledge. 032
--   documented the choice as "safe for availability but permissive
--   for privacy"; after the isolation work in 044 the permissive
--   half is the wrong default. A future embedding source type
--   added without a resolver branch should fail loudly at write
--   time, not leak quietly at read time.
--
-- THE FIX
--   1. The resolver now RAISES for an unknown source_type and for
--      a source row it cannot find. The embedding INSERT aborts,
--      upsertEmbeddings rejects, and triggerEmbedding logs the
--      failure ([embedding-trigger] in the server log) — content
--      stays unretrievable until someone adds the resolver branch,
--      which is the deny-by-default direction.
--   2. NULL now means exactly one thing: the source row exists and
--      genuinely has no brand (agency doc, brandless project,
--      unassigned meeting). Existence checks are anchored on the
--      source row itself, with LEFT JOINs for the brand walk, so a
--      real row with a missing optional link still resolves rather
--      than raising.
--   3. Backfill of the same principle: embeddings whose source row
--      has since been deleted are removed. The app deletes
--      embeddings alongside their source (deleteEmbeddings), but
--      anything deleted outside that path left chunks behind that
--      retrieval would still serve.
--
--   No application change and no schema_version gate bump: the
--   function signature is unchanged, so builds on either side of
--   this migration behave identically at the call site.
-- ============================================================

BEGIN;

CREATE OR REPLACE FUNCTION resolve_embedding_brand(
  p_source_type embedding_source_type,
  p_source_id   UUID
)
RETURNS UUID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_brand_id UUID;
  v_found BOOLEAN;
BEGIN
  CASE p_source_type

    -- Knowledge base document: brand_id is stored directly and is
    -- NULL for agency-scope documents. Authoritative, no join.
    WHEN 'document' THEN
      SELECT d.brand_id INTO v_brand_id
      FROM knowledge_base_documents d
      WHERE d.id = p_source_id;
      v_found := FOUND;

    -- Brand guidelines / strategy: source_id IS the brand id, so a
    -- missing brand is by definition unresolvable.
    WHEN 'brand_guidelines' THEN
      SELECT b.id INTO v_brand_id
      FROM brands b
      WHERE b.id = p_source_id;
      v_found := FOUND;

    -- Transcript: either a meetings row (brand direct, else via its
    -- project) or a meeting_sessions row (via room -> project).
    -- LEFT JOINs throughout: a meeting with no project or a session
    -- in an unassigned room is a real row with no brand, not an
    -- error.
    WHEN 'meeting_transcript' THEN
      SELECT COALESCE(m.brand_id, p.brand_id) INTO v_brand_id
      FROM meetings m
      LEFT JOIN projects p ON p.id = m.project_id
      WHERE m.id = p_source_id;
      v_found := FOUND;

      IF NOT v_found THEN
        SELECT p.brand_id INTO v_brand_id
        FROM meeting_sessions s
        LEFT JOIN meeting_rooms r ON r.id = s.room_id
        LEFT JOIN projects p      ON p.id = r.project_id
        WHERE s.id = p_source_id;
        v_found := FOUND;
      END IF;

    -- Brief: briefs first, then service_briefs (same source_type).
    WHEN 'brief' THEN
      SELECT p.brand_id INTO v_brand_id
      FROM briefs br
      LEFT JOIN projects p ON p.id = br.project_id
      WHERE br.id = p_source_id;
      v_found := FOUND;

      IF NOT v_found THEN
        SELECT p.brand_id INTO v_brand_id
        FROM service_briefs sb
        LEFT JOIN projects p ON p.id = sb.project_id
        WHERE sb.id = p_source_id;
        v_found := FOUND;
      END IF;

    -- Content item: task -> project -> brand.
    WHEN 'content_item' THEN
      SELECT p.brand_id INTO v_brand_id
      FROM content_items ci
      LEFT JOIN tasks t    ON t.id = ci.task_id
      LEFT JOIN projects p ON p.id = t.project_id
      WHERE ci.id = p_source_id;
      v_found := FOUND;

    -- Comment: task -> project -> brand.
    WHEN 'comment' THEN
      SELECT p.brand_id INTO v_brand_id
      FROM comments c
      LEFT JOIN tasks t    ON t.id = c.task_id
      LEFT JOIN projects p ON p.id = t.project_id
      WHERE c.id = p_source_id;
      v_found := FOUND;

    -- Deny by default: a source type without a resolver branch must
    -- fail the write, not become knowledge every brand can retrieve.
    ELSE
      RAISE EXCEPTION
        'resolve_embedding_brand: no resolver for source_type "%" — add a branch in migration 045''s successor before embedding this type',
        p_source_type;
  END CASE;

  IF NOT v_found THEN
    RAISE EXCEPTION
      'resolve_embedding_brand: % row % does not exist — refusing to embed content whose brand cannot be established',
      p_source_type, p_source_id;
  END IF;

  RETURN v_brand_id;
END;
$$;

-- ------------------------------------------------------------
-- Backfill: remove embeddings whose source row no longer exists.
-- Same principle applied retroactively — a chunk that cannot be
-- traced to a live source row must not be retrievable. Counts are
-- reported per type so the deletion is auditable in the migration
-- output.
-- ------------------------------------------------------------
DO $$
DECLARE
  n BIGINT;
BEGIN
  DELETE FROM embeddings e
  WHERE e.source_type = 'document'
    AND NOT EXISTS (SELECT 1 FROM knowledge_base_documents d WHERE d.id = e.source_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN RAISE NOTICE 'orphaned document embeddings removed: %', n; END IF;

  DELETE FROM embeddings e
  WHERE e.source_type = 'brand_guidelines'
    AND NOT EXISTS (SELECT 1 FROM brands b WHERE b.id = e.source_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN RAISE NOTICE 'orphaned brand_guidelines embeddings removed: %', n; END IF;

  DELETE FROM embeddings e
  WHERE e.source_type = 'meeting_transcript'
    AND NOT EXISTS (SELECT 1 FROM meetings m WHERE m.id = e.source_id)
    AND NOT EXISTS (SELECT 1 FROM meeting_sessions s WHERE s.id = e.source_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN RAISE NOTICE 'orphaned meeting_transcript embeddings removed: %', n; END IF;

  DELETE FROM embeddings e
  WHERE e.source_type = 'brief'
    AND NOT EXISTS (SELECT 1 FROM briefs br WHERE br.id = e.source_id)
    AND NOT EXISTS (SELECT 1 FROM service_briefs sb WHERE sb.id = e.source_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN RAISE NOTICE 'orphaned brief embeddings removed: %', n; END IF;

  DELETE FROM embeddings e
  WHERE e.source_type = 'content_item'
    AND NOT EXISTS (SELECT 1 FROM content_items ci WHERE ci.id = e.source_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN RAISE NOTICE 'orphaned content_item embeddings removed: %', n; END IF;

  DELETE FROM embeddings e
  WHERE e.source_type = 'comment'
    AND NOT EXISTS (SELECT 1 FROM comments c WHERE c.id = e.source_id);
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN RAISE NOTICE 'orphaned comment embeddings removed: %', n; END IF;
END $$;

INSERT INTO schema_versions (version) VALUES ('045')
  ON CONFLICT DO NOTHING;

COMMIT;
