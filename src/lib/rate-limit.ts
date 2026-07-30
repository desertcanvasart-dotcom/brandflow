interface Attempt {
  count: number
  resetAt: number
}

const buckets = new Map<string, Attempt>()

/**
 * Fixed-window limiter for unauthenticated endpoints that cost something to
 * serve — right now, the one that emails a password reset link.
 *
 * Deliberately in-memory: it holds per process, so a multi-instance deployment
 * effectively multiplies the limit by the instance count. That is enough to
 * stop someone using the endpoint to mail-bomb an address, which is the threat
 * here, but it is not a security boundary. Move it to Postgres or Redis before
 * relying on it for anything stronger.
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now()
  const existing = buckets.get(key)

  if (!existing || now >= existing.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs })
    sweep(now)
    return { allowed: true, retryAfterMs: 0 }
  }

  if (existing.count >= limit) {
    return { allowed: false, retryAfterMs: existing.resetAt - now }
  }

  existing.count += 1
  return { allowed: true, retryAfterMs: 0 }
}

/** Drop expired buckets so the map cannot grow without bound. */
function sweep(now: number) {
  if (buckets.size < 1000) return
  for (const [key, attempt] of buckets) {
    if (now >= attempt.resetAt) buckets.delete(key)
  }
}
