/** Next.js calls this once when a server starts. */
export async function register() {
  // The import has to sit inside this check. Next.js also compiles this file for
  // the edge runtime, and only drops the Node-only code when it is nested here;
  // an early return breaks the build.
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    // Only on Railway. A laptop running this build with production settings, or
    // the build itself, must never start publishing clients' posts.
    if (!process.env.RAILWAY_ENVIRONMENT_ID || process.env.NEXT_PHASE === 'phase-production-build') return
    const { startPublisher } = await import('@/lib/social/publisher')
    startPublisher()
  }
}
