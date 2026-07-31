import { supabaseAdmin } from '@/lib/supabase/admin'
import { transcribeAudio } from '@/lib/deepgram/transcribe'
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
    const { transcript, paragraphs } = await transcribeAudio(url)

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

    await supabaseAdmin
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
