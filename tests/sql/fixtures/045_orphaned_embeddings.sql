-- ============================================================
-- Fixture for 045_strict_brand_resolution — applied BEFORE 045,
-- while 032's PERMISSIVE resolver is still in force (unresolvable
-- returns NULL instead of raising). That permissiveness is exactly
-- what lets these orphaned rows exist, and 045's backfill exists to
-- delete them.
--
-- Four embeddings, tagged in metadata.h45:
--   live_brand   document embedding, source exists, brand E1 -> survives
--   live_agency  document embedding, source exists, brand NULL -> survives
--                (NULL brand + live source is the legitimate agency case
--                 045 must NOT delete)
--   orphan_doc   document embedding, source row never existed -> deleted
--   orphan_bg    brand_guidelines embedding, brand never existed -> deleted
--
-- Prefix f0450000. The 032 trigger resolves brand_id on insert, so
-- none is supplied here.
-- ============================================================
BEGIN;

INSERT INTO auth.users (id, aud, role, email) VALUES
  ('f0450000-0000-4000-8000-000000000009', 'authenticated', 'authenticated', 'h45-uploader@test.local');

INSERT INTO organizations (id, name, slug) VALUES
  ('f0450000-0000-4000-8000-0000000000aa', 'H45 Org', 'h45-org');

INSERT INTO brands (id, organization_id, name, slug) VALUES
  ('f0450000-0000-4000-8000-0000000000e1', 'f0450000-0000-4000-8000-0000000000aa', 'H45 E1', 'h45-e1');

INSERT INTO knowledge_base_documents (id, organization_id, brand_id, title, extracted_text, uploaded_by) VALUES
  ('f0450000-0000-4000-8000-000000000001', 'f0450000-0000-4000-8000-0000000000aa',
   'f0450000-0000-4000-8000-0000000000e1', 'H45 brand doc',  'brand doc body',
   'f0450000-0000-4000-8000-000000000009'),
  ('f0450000-0000-4000-8000-000000000002', 'f0450000-0000-4000-8000-0000000000aa',
   NULL,                                    'H45 agency doc', 'agency doc body',
   'f0450000-0000-4000-8000-000000000009');

INSERT INTO embeddings (organization_id, source_type, source_id, chunk_text, embedding, metadata) VALUES
  ('f0450000-0000-4000-8000-0000000000aa', 'document',
   'f0450000-0000-4000-8000-000000000001', 'h45 live brand chunk',
   ('[1' || repeat(',0', 1535) || ']')::vector, '{"h45": "live_brand"}'),
  ('f0450000-0000-4000-8000-0000000000aa', 'document',
   'f0450000-0000-4000-8000-000000000002', 'h45 live agency chunk',
   ('[1' || repeat(',0', 1535) || ']')::vector, '{"h45": "live_agency"}'),
  ('f0450000-0000-4000-8000-0000000000aa', 'document',
   'f0450000-0000-4000-8000-0000000000d1', 'h45 orphan doc chunk',
   ('[1' || repeat(',0', 1535) || ']')::vector, '{"h45": "orphan_doc"}'),
  ('f0450000-0000-4000-8000-0000000000aa', 'brand_guidelines',
   'f0450000-0000-4000-8000-0000000000d2', 'h45 orphan guidelines chunk',
   ('[1' || repeat(',0', 1535) || ']')::vector, '{"h45": "orphan_bg"}');

COMMIT;
