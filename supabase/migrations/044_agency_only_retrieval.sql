-- ============================================================
-- 044_agency_only_retrieval.sql
--
-- Close the "no brand means every brand" retrieval hole.
--
-- THE PROBLEM
--   match_embeddings treats filter_brand_id NULL as "no filter":
--   the whole organization, every brand's material. That is the
--   right meaning for the Hub's org-wide Ask, but it is also what
--   every client-facing generation route silently gets when its
--   optional brandId is absent — a forgotten brand widens
--   retrieval to all brands and nothing fails or logs. The
--   permissive reading and the intentional one are
--   indistinguishable at the database.
--
-- THE FIX
--   A third, explicit mode. filter_agency_only = TRUE restricts
--   retrieval to agency-scope rows (brand_id IS NULL) regardless
--   of filter_brand_id. Client-facing callers with no brand now
--   ask for that mode (src/lib/ai/embedding-service.ts), so their
--   failure direction is "agency knowledge only" instead of
--   "every client's material". Org-wide search remains available
--   and remains the default, because operator surfaces (Hub Ask,
--   global search) legitimately want it.
--
--   DROP first, deliberately: CREATE OR REPLACE cannot change a
--   function's argument list — it would create a second overload
--   and leave the old one resolvable. The new parameter's DEFAULT
--   keeps existing callers working, including a deployed build
--   that predates this migration.
-- ============================================================

BEGIN;

DROP FUNCTION IF EXISTS match_embeddings(
  vector(1536), UUID, FLOAT, INTEGER, embedding_source_type, UUID
);

CREATE FUNCTION match_embeddings(
  query_embedding vector(1536),
  match_org_id UUID,
  match_threshold FLOAT DEFAULT 0.7,
  match_count INTEGER DEFAULT 10,
  filter_source_type embedding_source_type DEFAULT NULL,
  filter_brand_id UUID DEFAULT NULL,
  filter_agency_only BOOLEAN DEFAULT FALSE
)
RETURNS TABLE (
  id UUID,
  source_type embedding_source_type,
  source_id UUID,
  chunk_text TEXT,
  metadata JSONB,
  similarity FLOAT
)
LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT e.id, e.source_type, e.source_id, e.chunk_text, e.metadata,
    1 - (e.embedding <=> query_embedding) AS similarity
  FROM embeddings e
  WHERE e.organization_id = match_org_id
    AND (filter_source_type IS NULL OR e.source_type = filter_source_type)
    AND (
      CASE
        -- Agency-only: nothing brand-owned, whoever asks.
        WHEN filter_agency_only THEN e.brand_id IS NULL
        -- Brand: that client's knowledge plus agency knowledge.
        WHEN filter_brand_id IS NOT NULL THEN
          e.brand_id = filter_brand_id OR e.brand_id IS NULL
        -- Neither: organization-wide, for operator surfaces.
        ELSE TRUE
      END
    )
    AND 1 - (e.embedding <=> query_embedding) > match_threshold
  ORDER BY e.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

INSERT INTO schema_versions (version) VALUES ('044')
  ON CONFLICT DO NOTHING;

COMMIT;
