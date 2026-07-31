-- ============================================================
-- 041_speaker_names.sql
--
-- Lets a person put names to diarized voices.
--
-- Deepgram separates the voices in a recording but cannot know who
-- they belong to, so segments arrive labelled "Speaker 1", "Speaker 2".
-- The people ARE known — session_participants records who was in the
-- meeting — but only a human who was there can say which voice is
-- which. This column stores that mapping, e.g.
--   {"Speaker 1": "Faris Hussein", "Speaker 2": "Rabab Saber"}
-- applied at render over segments whose stored labels never change,
-- so a wrong mapping is correctable without re-transcribing.
-- ============================================================

BEGIN;

ALTER TABLE meeting_sessions
  ADD COLUMN IF NOT EXISTS speaker_map JSONB NOT NULL DEFAULT '{}';

COMMENT ON COLUMN meeting_sessions.speaker_map IS
  'Human-assigned names for diarized speaker labels, applied at render. Segments keep their original "Speaker N" labels.';

INSERT INTO schema_versions (version) VALUES ('041') ON CONFLICT DO NOTHING;

COMMIT;
