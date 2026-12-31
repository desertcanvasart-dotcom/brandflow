import { NextRequest, NextResponse } from 'next/server'
import { publishDuePosts } from '@/lib/social/publish-due'

/**
 * Backup trigger for scheduled publishing. The app runs the same job itself
 * every minute (src/lib/social/publisher.ts); running both is safe.
 */
export async function GET(req: NextRequest) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  try {
    return NextResponse.json(await publishDuePosts())
  } catch (error) {
    console.error('[publish-scheduled] Failed:', error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
