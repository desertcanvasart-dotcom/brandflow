import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { transcribeSession } from '@/lib/meetings/transcribe-session'
import { isEgressActive } from '@/lib/livekit/egress'
import type { Database } from '@/types/database'

type SessionRow = Database['public']['Tables']['meeting_sessions']['Row']

/**
 * Finds finished recordings and transcribes them.
 *
 * This is the authority on when a session's recording is done, not the app.
 * Nothing in the UI calls endSession — both dashboard leave handlers only
 * clear local state — so sessions sit with ended_at NULL forever, and an
 * earlier version of this sweeper that required ended_at would never have
 * looked at them.
 *
 * Making "leave" end the session would not fix it either: one participant
 * leaving must not stop the recording for everyone still talking.
 *
 * LiveKit already knows. It stops a room-composite egress by itself when the
 * room empties, and finalises the file at that point. So the signal is the
 * egress no longer being active, which is what this checks.
 */

/** Leaves a just-started meeting alone; nothing finishes this fast. */
const MIN_AGE_MINUTES = 2

/** Bounds one run against LiveKit, Deepgram and the request timeout alike. */
const MAX_PER_RUN = 10

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const startedBefore = new Date(Date.now() - MIN_AGE_MINUTES * 60_000).toISOString()

  try {
    const { data: rows } = await supabaseAdmin
      .from('meeting_sessions')
      .select('id, transcript_status, recording_egress_id, started_at, ended_at')
      .in('transcript_status', ['recording', 'processing'])
      .lt('started_at', startedBefore)
      .order('started_at', { ascending: true })
      .limit(MAX_PER_RUN)
      .returns<Pick<SessionRow, 'id' | 'transcript_status' | 'recording_egress_id' | 'started_at' | 'ended_at'>[]>()

    if (!rows?.length) {
      return NextResponse.json({ examined: 0, message: 'Nothing awaiting transcription' })
    }

    let transcribed = 0
    let stillRecording = 0
    let skipped = 0

    for (const row of rows) {
      if (row.transcript_status === 'recording') {
        if (!row.recording_egress_id) {
          // Marked recording with no egress to check — nothing will ever
          // finish it, so stop claiming it is in progress.
          await supabaseAdmin
            .from('meeting_sessions')
            .update({ transcript_status: 'none' })
            .eq('id', row.id)
          skipped++
          continue
        }

        const active = await isEgressActive(row.recording_egress_id)

        if (active === null) {
          // Could not reach LiveKit. Leave the row alone rather than
          // transcribe a file that may still be being written.
          skipped++
          continue
        }

        if (active) {
          stillRecording++
          continue
        }

        // Egress has finished, so the file is final. Close the session out
        // if nothing else did — this is where ended_at and duration come
        // from in practice, since no UI path sets them.
        const endedAt = row.ended_at ?? new Date().toISOString()
        const duration = Math.round(
          (new Date(endedAt).getTime() - new Date(row.started_at).getTime()) / 1000,
        )

        await supabaseAdmin
          .from('meeting_sessions')
          .update({
            ended_at: endedAt,
            duration_seconds: duration,
            transcript_status: 'processing',
          })
          .eq('id', row.id)
      }

      await transcribeSession(row.id)
      transcribed++
    }

    return NextResponse.json({ examined: rows.length, transcribed, stillRecording, skipped })
  } catch (error) {
    console.error('[transcribe-sessions] Run failed:', error)
    return NextResponse.json({ error: 'Sweep failed' }, { status: 500 })
  }
}
