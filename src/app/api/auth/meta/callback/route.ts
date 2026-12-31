import { NextRequest, NextResponse } from 'next/server'
import { authorizeBrandConnect } from '@/lib/social/connect-auth'
import {
  exchangeForLongLivedToken,
  exchangeMetaCode,
  getMetaUser,
  getMissingMetaScopes,
  getPages,
} from '@/lib/social/meta'
import {
  META_COOKIE_PATH,
  META_PENDING_COOKIE,
  META_STATE_COOKIE,
  saveMetaConnection,
  sealPending,
  type PendingMetaConnection,
} from '@/lib/social/meta-connection'

const UUID = /^[0-9a-f-]{36}$/i

export async function GET(request: NextRequest) {
  let brandId: string | undefined
  let storedState: string | undefined
  try {
    const stored = JSON.parse(request.cookies.get(META_STATE_COOKIE)?.value ?? '{}')
    storedState = stored.state
    if (UUID.test(stored.brandId ?? '')) brandId = stored.brandId
  } catch {
    // Unreadable cookie: treated as a missing one below.
  }

  /** Back to the brand's Social tab, which explains the outcome. One use per state. */
  const finish = (result: string, reason?: string) => {
    const query = `meta=${result}${reason ? `&reason=${reason}` : ''}`
    const path = brandId ? `/brands/${brandId}?tab=social&${query}` : `/settings?section=social-media&${query}`
    const response = NextResponse.redirect(new URL(path, process.env.NEXT_PUBLIC_APP_URL!))
    response.cookies.set(META_STATE_COOKIE, '', { maxAge: 0, path: META_COOKIE_PATH })
    return response
  }

  const params = request.nextUrl.searchParams
  const state = params.get('state')
  if (!brandId || !state || !storedState || state !== storedState) return finish('error', 'state_mismatch')
  if (params.get('error')) return finish('error', 'cancelled')
  const code = params.get('code')
  if (!code) return finish('error', 'no_code')

  try {
    const auth = await authorizeBrandConnect(brandId)
    if (!auth.ok) return finish('error', auth.reason)

    const short = await exchangeMetaCode(code, `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/meta/callback`)
    const long = await exchangeForLongLivedToken(short.access_token)

    if ((await getMissingMetaScopes(long.access_token)).length > 0) {
      return finish('error', 'missing_permission')
    }

    const [fbUser, pages] = await Promise.all([getMetaUser(long.access_token), getPages(long.access_token)])
    if (pages.length === 0) return finish('error', 'no_pages')

    const pending: PendingMetaConnection = {
      token: long.access_token,
      tokenExpiresAt: long.expires_in ? new Date(Date.now() + long.expires_in * 1000).toISOString() : null,
      brandId,
      fbUserId: fbUser.id,
      fbUserName: fbUser.name,
    }

    if (pages.length === 1) {
      await saveMetaConnection({ orgId: auth.orgId, userId: auth.userId, pending, page: pages[0] })
      return finish('connected')
    }

    const response = finish('select_page')
    response.cookies.set(META_PENDING_COOKIE, sealPending(pending), {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 600,
      path: META_COOKIE_PATH,
    })
    return response
  } catch (error) {
    console.error('[meta] OAuth callback failed:', error instanceof Error ? error.message : error)
    return finish('error', 'failed')
  }
}
