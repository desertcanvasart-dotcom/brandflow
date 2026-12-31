import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/supabase/admin'

/**
 * Who may attach a social account to a brand.
 *
 * The connect routes save with the service role, so nothing else checks this.
 * social_connections is unique on (brand_id, platform), and a save is an
 * upsert: without the brand check, naming another organization's brand would
 * REPLACE that organization's connection.
 *
 * Call it at every step that starts or saves a connection, not only the first.
 * The brand id between steps comes from a cookie the browser can edit, and the
 * org must always come from the session. Admin-only, matching
 * social.disconnect and the intent stated in migration 029.
 */
export type ConnectAuth =
  | { ok: true; userId: string; orgId: string }
  | { ok: false; status: 401 | 403 | 404; reason: 'signed_out' | 'not_admin' | 'brand_not_found'; message: string }

type SessionUser = Pick<User, 'id' | 'app_metadata'>

export async function checkBrandConnect(
  user: SessionUser | null,
  brandId: string,
  brandInOrg: (brandId: string, orgId: string) => Promise<boolean>,
): Promise<ConnectAuth> {
  if (!user) {
    return { ok: false, status: 401, reason: 'signed_out', message: 'Please sign in again.' }
  }
  const orgId = user.app_metadata?.organization_id as string | undefined
  if (!orgId || user.app_metadata?.user_role !== 'admin') {
    return { ok: false, status: 403, reason: 'not_admin', message: 'Only an admin can connect social accounts.' }
  }
  if (!(await brandInOrg(brandId, orgId))) {
    return { ok: false, status: 404, reason: 'brand_not_found', message: 'Brand not found.' }
  }
  return { ok: true, userId: user.id, orgId }
}

export async function authorizeBrandConnect(brandId: string): Promise<ConnectAuth> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return checkBrandConnect(user, brandId, async (id, orgId) => {
    // A malformed id makes Postgres error rather than match; both mean "no".
    const { data } = await supabaseAdmin
      .from('brands')
      .select('id')
      .eq('id', id)
      .eq('organization_id', orgId)
      .maybeSingle()
    return !!data
  })
}
