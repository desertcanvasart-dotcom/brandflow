import { supabaseAdmin } from '@/lib/supabase/admin'
import { decrypt, encrypt } from '@/lib/email/encryption'
import { getInstagramAccount, instagramEnabled, metaScopes } from '@/lib/social/meta'
import type { SocialPage } from '@/lib/social/types'

export const META_STATE_COOKIE = 'meta_oauth_state'
export const META_PENDING_COOKIE = 'meta_pages_data'
export const META_COOKIE_PATH = '/api/auth/meta'

/**
 * What the Page picker needs between the OAuth callback and the choice.
 *
 * Only the user token, encrypted. The Pages themselves are fetched again: each
 * carries its own access token, and about seven of them overflowed the 4 KB
 * cookie limit, which browsers handle by silently dropping the cookie.
 */
export interface PendingMetaConnection {
  token: string
  tokenExpiresAt: string | null
  brandId: string
  fbUserId: string
  fbUserName: string
}

export function sealPending(pending: PendingMetaConnection): string {
  return encrypt(JSON.stringify(pending))
}

export function openPending(cookie: string | undefined): PendingMetaConnection | null {
  if (!cookie) return null
  try {
    return JSON.parse(decrypt(cookie)) as PendingMetaConnection
  } catch {
    return null
  }
}

/** Save the chosen Page (and its Instagram account, when enabled) for a brand. */
export async function saveMetaConnection(params: {
  /** From authorizeBrandConnect — never from a cookie or request body. */
  orgId: string
  userId: string
  pending: PendingMetaConnection
  page: SocialPage
}): Promise<void> {
  const { orgId, userId, pending, page } = params
  if (!page.accessToken) throw new Error('Facebook did not return an access token for this Page')

  const igAccount = instagramEnabled() ? await getInstagramAccount(page.id, page.accessToken) : null

  const shared = {
    organization_id: orgId,
    brand_id: pending.brandId,
    access_token: pending.token,
    token_expires_at: pending.tokenExpiresAt,
    platform_page_id: page.id,
    platform_page_name: page.name,
    page_access_token: page.accessToken,
    scopes: metaScopes(),
    connected_by: userId,
    is_active: true,
  }

  const { error } = await supabaseAdmin.from('social_connections').upsert(
    {
      ...shared,
      platform: 'facebook',
      platform_user_id: pending.fbUserId,
      platform_user_name: pending.fbUserName,
      platform_page_url: `https://www.facebook.com/${page.id}`,
      metadata: { instagram_business_account_id: igAccount?.id ?? null },
    },
    { onConflict: 'brand_id,platform' },
  )
  if (error) throw new Error(`Could not save the Facebook connection: ${error.message}`)

  if (igAccount) {
    const { error: igError } = await supabaseAdmin.from('social_connections').upsert(
      {
        ...shared,
        platform: 'instagram',
        platform_user_id: igAccount.id,
        platform_user_name: igAccount.username ?? igAccount.name ?? pending.fbUserName,
        metadata: { facebook_page_id: page.id, instagram_business_account_id: igAccount.id },
      },
      { onConflict: 'brand_id,platform' },
    )
    // Facebook is saved and usable, so this is reported rather than thrown.
    if (igError) console.error('[meta] Instagram connection not saved:', igError.message)
  }
}
