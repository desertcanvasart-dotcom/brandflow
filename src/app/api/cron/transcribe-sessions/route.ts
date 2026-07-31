import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { transcribeSession } from '@/lib/meetings/transcribe-session'
import { stopSessionRecording } from '@/lib/livekit/egress'
import type { Database } from '@/types/database'

type SessionRow = Database['public']['Tables']['meeting_sessions']['Row']

/**
 * Catches sessions whose transcription never completed.
 *
 * endSession schedules transcription with an in-process timer, which does not
 * survive a deploy or a crash — and this app redeploys on every push to main.
 * Without a sweeper, a meeting that ended during a deploy would sit at
 * 'processing' forever with nothing looking at it, which reads to the user as
 * a feature that silently does not work.
 *
 * Also stops egresses left running by a session that ended badly. Those keep
 * recording, and keep billing, until something stops them.
 */

/** Long enough that a transcription genuinely in flight is not restarted under itself. */
const STALE_AFTER_MINUTES = 15

/** Bounds one run against Deepgram and the request timeout alike. */
const MAX_PER_RUN = 10

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const staleBefore = new Date(Date.now() - STALE_AFTER_MINUTES * 60_000).toISOString()

  try {
    const { data: rows } = await supabaseAdmin
      .from('meeting_sessions')
      .select('id, transcript_status, recording_egress_id, ended_at')
      .in('transcript_status', ['recording', 'processing'])
      .not('ended_at', 'is', null)
      .lt('ended_at', staleBefore)
      .order('ended_at', { ascending: true })
      .limit(MAX_PER_RUN)
      .returns<Pick<SessionRow, 'id' | 'transcript_status' | 'recording_egress_id' | 'ended_at'>[]>()

    if (!rows?.length) {
      return NextResponse.json({ swept: 0, message: 'No stale sessions' })
    }

    let transcribed = 0
    let egressStopped = 0

    for (const row of rows) {
      // A row still marked 'recording' after ending means the stop never ran.
      // Stop it before transcribing, or the file is still being written.
      if (row.transcript_status === 'recording' && row.recording_egress_id) {
        const stop = await stopSessionRecording(row.recording_egress_id)
        if (stop.ok) egressStopped++

        await supabaseAdmin
          .from('meeting_sessions')
          .update({ transcript_status: 'processing' })
          .eq('id', row.id)

        // Give egress time to finalise; this row is picked up next run.
        continue
      }

      await transcribeSession(row.id)
      transcribed++
    }

    return NextResponse.json({ swept: rows.length, transcribed, egressStopped })
  } catch (error) {
    console.error('[transcribe-sessions] Run failed:', error)
    return NextResponse.json({ error: 'Sweep failed' }, { status: 500 })
  }
}
