import { publishDuePosts } from '@/lib/social/publish-due'

/**
 * Runs publishDuePosts every minute for as long as this server is up.
 *
 * GitHub's schedule was meant to do this every 15 minutes and in practice ran
 * hours apart. Railway keeps one always-on instance of this app, so the app can
 * keep the time itself. During a deploy two instances overlap; claims in
 * publishDuePosts make that harmless.
 */
const INTERVAL_MS = 60_000

export interface PublisherStatus {
  running: boolean
  lastRunAt: string | null
  lastSuccessAt: string | null
  lastError: string | null
}

// On globalThis because the server start-up hook and the route handlers are
// bundled separately and would otherwise each get their own copy.
const store = globalThis as typeof globalThis & { __publisher?: PublisherStatus }

export function publisherStatus(): PublisherStatus {
  return store.__publisher ?? { running: false, lastRunAt: null, lastSuccessAt: null, lastError: null }
}

export function startPublisher(run: () => Promise<unknown> = publishDuePosts, intervalMs = INTERVAL_MS): void {
  if (store.__publisher?.running) return
  const status: PublisherStatus = { running: true, lastRunAt: null, lastSuccessAt: null, lastError: null }
  store.__publisher = status

  // Each run schedules the next, so a slow one is never overlapped.
  const tick = async () => {
    status.lastRunAt = new Date().toISOString()
    try {
      await run()
      status.lastSuccessAt = new Date().toISOString()
      status.lastError = null
    } catch (err) {
      status.lastError = err instanceof Error ? err.message : String(err)
      console.error('[publisher] Run failed:', status.lastError)
    }
    setTimeout(tick, intervalMs)
  }
  setTimeout(tick, intervalMs)
  console.log('[publisher] Started')
}
