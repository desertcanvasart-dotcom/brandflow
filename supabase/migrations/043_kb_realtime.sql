-- ============================================================
-- 043_kb_realtime.sql
--
-- Add knowledge_base_documents to the realtime publication — and
-- every other table use-realtime.ts subscribes to, because one
-- missing table silently kills them all.
--
-- WHY KNOWLEDGE BASE
--   The Intelligence Hub caches its document list client-side, and
--   rows are written from outside the browser session looking at
--   them: the seeding harness (scripts/seed-knowledge-base.ts)
--   inserts directly, the embedding worker flips embedding_status
--   after upload, and teammates upload from their own sessions. None
--   of those writers can invalidate another client's cache, so the
--   page showed stale cards until the next background refetch.
--
-- WHY THE REST
--   Discovered while verifying this migration: when a channel's
--   postgres_changes bindings include even ONE table that is not in
--   the publication, Realtime rejects the whole subscription — the
--   join reports ok, then a system error tears down every binding on
--   the channel, and NO table delivers events. The dashboard's
--   db-changes channel (src/hooks/use-realtime.ts) subscribes to all
--   the tables below on one channel, so realtime invalidation only
--   works if every one of them is in the publication. Before this
--   migration only notifications and the chat tables (008, 023-026)
--   were — meaning every other realtime invalidation was silently
--   dead, everywhere.
--
--   This is also why the publication is reconciled as a list here,
--   idempotently: ALTER PUBLICATION ... ADD TABLE errors on a table
--   already present, and future tables added to the hook must be
--   added here (or in a later migration) or they will break the
--   whole channel again.
--
-- Event delivery is still governed by RLS: a subscriber only
-- receives events for rows their SELECT policies let them read, so
-- nothing crosses tenants.
-- ============================================================

BEGIN;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tasks',
    'projects',
    'comments',
    'content_items',
    'phases',
    'brands',
    'meetings',
    'annotations',
    'meeting_sessions',
    'session_participants',
    'knowledge_base_documents'
  ]
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;

INSERT INTO schema_versions (version) VALUES ('043')
  ON CONFLICT DO NOTHING;

COMMIT;
