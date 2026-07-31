import { supabaseAdmin } from '@/lib/supabase/admin'
import { transcribeAudio, type TranscriptionLanguage } from '@/lib/deepgram/transcribe'
import { recordingUrl } from '@/lib/livekit/egress'

/**
 * Turns a finished recording into a stored transcript.
 *
 * Runs after the session has ended, against the file egress wrote to R2.
 * Deepgram's prerecorded API takes a URL and fetches it itself, so the
 * recording has to be readable before this is called — see the delay in
 * `scheduleTranscription`.
 *
 * Never throws. A failed transcription must not fail the thing that triggered
 * it, which is usually a person clicking "leave meeting"; the outcome is
 * recorded on the row instead, where the UI can show it.
 */
export async function transcribeSession(sessionId: string): Promise<void> {
  const url = recordingUrl(sessionId)

  try {
    // The room says what language its meetings are held in; Deepgram has to
    // be told, and when it is not it assumes English and drops the rest.
    const { data: sessionRow } = await supabaseAdmin
      .from('meeting_sessions')
      .select('room_id, meeting_rooms!inner(settings)')
      .eq('id', sessionId)
      .maybeSingle<{ room_id: string; meeting_rooms: { settings: { language?: string } | null } }>()

    const configured = sessionRow?.meeting_rooms?.settings?.language
    const language: TranscriptionLanguage =
      configured === 'ar' || configured === 'multi' ? configured : 'en'

    const { transcript, paragraphs } = await transcribeAudio(url, language)

    if (!transcript.trim()) {
      // A silent or empty recording is not a failure worth alarming anyone
      // about — an empty transcript is the honest result.
      await supabaseAdmin
        .from('meeting_sessions')
        .update({
          transcript_status: 'ready',
          transcript_text: '',
          transcript_segments: [],
          recording_url: url,
        })
        .eq('id', sessionId)
      return
    }

    const { data: updated } = await supabaseAdmin
      .from('meeting_sessions')
      .update({
        transcript_text: transcript,
        // Shaped for LiveTranscript, which reads { text, start }.
        transcript_segments: paragraphs,
        recording_url: url,
        transcript_status: 'ready',
        transcript_error: null,
      })
      .eq('id', sessionId)
      .select('room_id')
      .maybeSingle<{ room_id: string }>()

    // The transcript is the automation's input, so transcript-ready is the
    // moment to run it — not room-end, where it was originally hung. The
    // LiveKit webhook fired the automation the instant the room emptied,
    // ~15 minutes before the transcript existed, so the summary check found
    // nothing and every downstream step silently skipped. (That webhook is
    // not arriving at all in production, which is the other reason nothing
    // ran; this path depends on neither.)
    //
    // Summary, action-item tasks, KB embedding, notifications and the
    // participant summary email all hang off this call. It is idempotent on
    // the summary: re-transcribing a session will not regenerate it or
    // duplicate its tasks.
    if (updated?.room_id) {
      try {
        const { triggerPostMeetingAutomation } = await import('./post-meeting')
        await triggerPostMeetingAutomation(updated.room_id, sessionId)
      } catch (err) {
        // The transcript is already saved and shown; automation failing must
        // not mark the transcription failed.
        console.error(`[transcribe-session] Post-meeting automation failed:`, err)
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Transcription failed'
    console.error(`[transcribe-session] ${sessionId}:`, message)

    await supabaseAdmin
      .from('meeting_sessions')
      .update({ transcript_status: 'failed', transcript_error: message })
      .eq('id', sessionId)
      .then(() => {}, () => {})
  }
}

/**
 * Kicks off transcription without making the caller wait for it.
 *
 * The delay exists because egress finalises the file asynchronously: stopping
 * an egress returns before the object is written to R2, and Deepgram fetching
 * a URL that is not there yet fails the whole transcript. Waiting is cruder
 * than a webhook but has no moving parts, and the sweeper in
 * /api/cron/transcribe-sessions catches anything this misses.
 */
export function scheduleTranscription(sessionId: string, delayMs = 20_000): void {
  setTimeout(() => {
    transcribeSession(sessionId).catch(() => {})
  }, delayMs)
}
