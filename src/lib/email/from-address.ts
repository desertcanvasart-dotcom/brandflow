import { supabaseAdmin } from '@/lib/supabase/admin'
import { formatFromAddress } from './domains'
import { FROM_EMAIL } from './send'

/**
 * Resolves the From address for an organisation's outbound mail.
 *
 * Returns the tenant's own address when they have a verified sending domain,
 * and the platform address otherwise. "Otherwise" covers every failure: no
 * row, a domain still pending, a domain that has since broken, a database
 * that will not answer. None of those are worth failing a send over — the
 * From line is presentation, and delivering from the platform address beats
 * not delivering at all.
 *
 * Consequently this never throws and never returns null.
 *
 * See docs/SPEC-tenant-sending-domains.md.
 */

/** Only this status may produce a tenant address. Anything else falls back. */
const VERIFIED = 'verified'

async function lookup(orgId: string): Promise<string> {
  try {
    const { data, error } = await supabaseAdmin
      .from('organization_sending_domains')
      .select('domain, from_local_part, from_display_name, status')
      .eq('organization_id', orgId)
      .maybeSingle()

    if (error) {
      // A tenant losing their branding is a cosmetic regression; a thrown
      // error here would be a lost invitation. Log and fall back.
      console.error('[email/from] Lookup failed, using platform address:', error.message)
      return FROM_EMAIL
    }

    if (!data || data.status !== VERIFIED) return FROM_EMAIL

    return formatFromAddress({
      localPart: data.from_local_part,
      domain: data.domain,
      displayName: data.from_display_name,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error'
    console.error('[email/from] Lookup threw, using platform address:', message)
    return FROM_EMAIL
  }
}

/**
 * One-off resolution, for a send that handles a single organisation.
 *
 * Deliberately uncached: a module-level cache would keep serving the platform
 * address to a tenant who verified their domain minutes ago, for as long as
 * the process lives. Use {@link createFromAddressResolver} when sending in a
 * loop, where the cost is real and the window is short enough not to matter.
 */
export async function fromAddressForOrg(orgId: string): Promise<string> {
  return lookup(orgId)
}

/**
 * A resolver with its own cache, scoped to whatever created it.
 *
 * The digest and queue crons send many emails across a handful of
 * organisations; without this each message costs a round trip to answer a
 * question whose answer cannot change mid-run. Because the cache lives and
 * dies with the run, there is nothing to invalidate.
 */
export function createFromAddressResolver(): (orgId: string) => Promise<string> {
  const cache = new Map<string, Promise<string>>()

  return (orgId: string) => {
    const hit = cache.get(orgId)
    if (hit) return hit

    // Cache the promise, not the resolved value, so concurrent sends for one
    // org share a single query rather than racing to issue duplicates.
    const pending = lookup(orgId)
    cache.set(orgId, pending)
    return pending
  }
}
