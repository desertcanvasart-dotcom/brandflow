-- ============================================================
-- 038_session_recording_transcription.sql
--
-- Records meeting audio and transcribes it after the session ends.
--
-- The pieces for this were already here and unconnected: 022 gave
-- meeting_sessions a recording_url, transcript_text and
-- transcript_segments; /api/transcribe wraps Deepgram's prerecorded
-- API; LiveTranscript renders segments. Nothing produced any of it —
-- no recorder, no caller for the endpoint — so the panel was a viewer
-- for data that never arrived, while the marketing site advertised
-- "AI transcription (Deepgram)".
--
-- This adds only what the chain was missing: a handle on the running
-- egress so it can be stopped, and a status so the UI can say where a
-- transcript has got to rather than showing an empty list.
-- ============================================================

BEGIN;

ALTER TABLE meeting_sessions
  ADD COLUMN IF NOT EXISTS recording_egress_id TEXT,
  ADD COLUMN IF NOT EXISTS transcript_status TEXT NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS transcript_error TEXT;

-- 'none'       — nothing recorded (recording off, or session never started one)
-- 'recording'  — egress running
-- 'processing' — recording stopped, Deepgram not finished
-- 'ready'      — transcript_text populated
-- 'failed'     — see transcript_error
ALTER TABLE meeting_sessions
  DROP CONSTRAINT IF EXISTS meeting_sessions_transcript_status_check;

ALTER TABLE meeting_sessions
  ADD CONSTRAINT meeting_sessions_transcript_status_check CHECK (
    transcript_status IN ('none', 'recording', 'processing', 'ready', 'failed')
  );

COMMENT ON COLUMN meeting_sessions.recording_egress_id IS
  'LiveKit egress id while recording. Needed to stop it — without this a crashed end-session leaves the egress running and billing.';
COMMENT ON COLUMN meeting_sessions.transcript_status IS
  'Where transcription has got to. The UI reads this rather than inferring from an empty transcript, which cannot distinguish "processing" from "nothing was recorded".';

-- Lets the sweeper find sessions whose transcription never completed —
-- a stopped egress whose callback was lost would otherwise sit in
-- 'processing' forever with nothing looking at it.
CREATE INDEX IF NOT EXISTS idx_meeting_sessions_transcript_pending
  ON meeting_sessions(transcript_status, ended_at)
  WHERE transcript_status IN ('recording', 'processing');

COMMIT;
