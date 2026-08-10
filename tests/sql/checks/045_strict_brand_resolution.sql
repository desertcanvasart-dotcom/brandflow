-- ============================================================
-- Checks for 045_strict_brand_resolution.
--
-- Two halves, matching the migration:
--   1. The backfill (against fixtures/045_orphaned_embeddings.sql,
--      inserted while 032's permissive resolver still ruled):
--      orphaned chunks deleted, live chunks — including the
--      legitimately brandless agency one — untouched.
--   2. The strict resolver now in force: resolves live sources,
--      RAISES for a source row that does not exist, and the raise
--      propagates through the insert trigger so the write fails.
-- ============================================================

-- ── 1. Backfill outcome ──────────────────────────────────────
DO $$
DECLARE r record;
BEGIN
  IF EXISTS (SELECT 1 FROM embeddings WHERE metadata->>'h45' IN ('orphan_doc', 'orphan_bg')) THEN
    RAISE EXCEPTION '045 backfill: orphaned embeddings survived';
  END IF;

  SELECT * INTO r FROM embeddings WHERE metadata->>'h45' = 'live_brand';
  IF r IS NULL THEN
    RAISE EXCEPTION '045 backfill: live brand-doc embedding was deleted';
  END IF;
  IF r.brand_id IS DISTINCT FROM 'f0450000-0000-4000-8000-0000000000e1'::uuid THEN
    RAISE EXCEPTION '045: live brand-doc chunk has brand %, expected E1', r.brand_id;
  END IF;

  -- The distinction 045 draws: NULL brand + live source is agency
  -- knowledge, not an error, and must survive the purge.
  SELECT * INTO r FROM embeddings WHERE metadata->>'h45' = 'live_agency';
  IF r IS NULL THEN
    RAISE EXCEPTION '045 backfill: live agency-doc embedding was deleted — NULL brand misread as orphan';
  END IF;
  IF r.brand_id IS NOT NULL THEN
    RAISE EXCEPTION '045: agency-doc chunk acquired brand %', r.brand_id;
  END IF;
END $$;

-- ── 2. Strict resolver ───────────────────────────────────────
DO $$
DECLARE b uuid;
BEGIN
  -- Live brand doc resolves to its brand.
  b := resolve_embedding_brand('document', 'f0450000-0000-4000-8000-000000000001');
  IF b IS DISTINCT FROM 'f0450000-0000-4000-8000-0000000000e1'::uuid THEN
    RAISE EXCEPTION '045 resolver: brand doc resolved to %, expected E1', b;
  END IF;

  -- Live agency doc resolves to NULL — the one legitimate meaning
  -- NULL retains after 045.
  b := resolve_embedding_brand('document', 'f0450000-0000-4000-8000-000000000002');
  IF b IS NOT NULL THEN
    RAISE EXCEPTION '045 resolver: agency doc resolved to %, expected NULL', b;
  END IF;

  -- Missing source row: must RAISE, not return NULL. Permissive
  -- NULL here is the exact leak 045 closed.
  BEGIN
    b := resolve_embedding_brand('document', 'f0450000-0000-4000-8000-00000000dead');
    RAISE EXCEPTION '045 resolver: missing source returned % instead of raising', coalesce(b::text, 'NULL');
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%does not exist%' THEN RAISE; END IF;  -- re-raise our own sentinel
  END;

  -- And the trigger path: an INSERT for a nonexistent source must
  -- abort the write, leaving nothing retrievable.
  BEGIN
    INSERT INTO embeddings (organization_id, source_type, source_id, chunk_text, embedding)
    VALUES ('f0450000-0000-4000-8000-0000000000aa', 'document',
            'f0450000-0000-4000-8000-00000000dead', 'h45 must not persist',
            ('[1' || repeat(',0', 1535) || ']')::vector);
    RAISE EXCEPTION '045 trigger: embedding INSERT for a missing source was ALLOWED';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%does not exist%' THEN RAISE; END IF;
  END;

  IF EXISTS (SELECT 1 FROM embeddings WHERE chunk_text = 'h45 must not persist') THEN
    RAISE EXCEPTION '045 trigger: refused embedding persisted anyway';
  END IF;
END $$;
