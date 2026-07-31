import {
  EgressClient,
  EncodedFileOutput,
  EncodedFileType,
  S3Upload,
} from 'livekit-server-sdk'

/**
 * Records a meeting's audio to R2 so it can be transcribed once the session
 * ends.
 *
 * Audio only, deliberately. The output exists to be fed to Deepgram, and a
 * composited video of the call would cost far more to produce and store for
 * no gain to a transcript. Sessions that later want video need a second
 * egress, not a wider one here.
 *
 * Every function returns rather than throws. A recording is an enhancement to
 * a meeting, not part of it: a meeting must still start when egress is
 * misconfigured, and must still end when stopping the recording fails.
 */

const livekitHost = process.env.LIVEKIT_URL ?? ''
const apiKey = process.env.LIVEKIT_API_KEY ?? ''
const apiSecret = process.env.LIVEKIT_API_SECRET ?? ''

let _client: EgressClient | undefined
function egressClient(): EgressClient {
  if (!_client) _client = new EgressClient(livekitHost, apiKey, apiSecret)
  return _client
}

/** Where a session's audio lands. Keyed by session so a room can be re-recorded. */
export function recordingKey(sessionId: string): string {
  return `meeting-recordings/${sessionId}.ogg`
}

/** The public URL for a recording, which is what Deepgram fetches. */
export function recordingUrl(sessionId: string): string {
  const base = (process.env.R2_PUBLIC_URL ?? '').replace(/\/+$/, '')
  return `${base}/${recordingKey(sessionId)}`
}

export interface StartRecordingResult {
  egressId: string | null
  error: string | null
}

/**
 * Start recording a room's audio into R2.
 *
 * Returns a null egressId when recording could not start, including when the
 * credentials are absent — local development has no LiveKit or R2 by default,
 * and a developer joining a call there should not be met with an error about
 * a recorder they did not ask for.
 */
export async function startSessionRecording(
  livekitRoomId: string,
  sessionId: string,
): Promise<StartRecordingResult> {
  if (!livekitHost || !apiKey || !apiSecret) {
    return { egressId: null, error: 'LiveKit is not configured' }
  }
  if (!process.env.R2_ACCOUNT_ID || !process.env.R2_BUCKET_NAME) {
    return { egressId: null, error: 'R2 is not configured' }
  }

  try {
    const output = new EncodedFileOutput({
      fileType: EncodedFileType.OGG,
      filepath: recordingKey(sessionId),
      output: {
        case: 's3',
        value: new S3Upload({
          accessKey: process.env.R2_ACCESS_KEY_ID!,
          secret: process.env.R2_SECRET_ACCESS_KEY!,
          bucket: process.env.R2_BUCKET_NAME!,
          endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
          region: 'auto',
          forcePathStyle: true,
        }),
      },
    })

    const info = await egressClient().startRoomCompositeEgress(
      livekitRoomId,
      { file: output },
      { audioOnly: true },
    )

    return { egressId: info.egressId, error: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to start recording'
    console.error('[egress] Start failed:', message)
    return { egressId: null, error: message }
  }
}

/**
 * Whether an egress is still running.
 *
 * This is the signal that a recording has finished, and it is more reliable
 * than anything the app knows: LiveKit stops a room-composite egress by itself
 * when the room empties, and only finalises the file at that point. Waiting
 * for a person to click "leave" does not work — nothing in the UI calls
 * endSession, and even if it did, one participant leaving must not cut the
 * recording short for everyone still talking.
 *
 * Returns null when the answer cannot be determined, so callers can leave a
 * session alone rather than transcribe a file that is still being written.
 */
export async function isEgressActive(egressId: string): Promise<boolean | null> {
  try {
    const list = await egressClient().listEgress({ egressId })
    if (!list.length) return false
    // ACTIVE (1) and STARTING (0) both mean "still writing".
    const status = list[0].status
    return status === 0 || status === 1
  } catch (err) {
    console.error('[egress] Status check failed:', err instanceof Error ? err.message : err)
    return null
  }
}

/**
 * Stop a running recording.
 *
 * Safe to call for an egress that has already stopped — LiveKit answers with
 * an error, which is reported and swallowed. The alternative, letting it
 * throw, would leave a session that could not be ended.
 */
export async function stopSessionRecording(egressId: string): Promise<{ ok: boolean; error: string | null }> {
  try {
    await egressClient().stopEgress(egressId)
    return { ok: true, error: null }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to stop recording'
    console.error('[egress] Stop failed:', message)
    return { ok: false, error: message }
  }
}
