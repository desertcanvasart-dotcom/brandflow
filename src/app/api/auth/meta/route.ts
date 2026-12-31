import { NextRequest, NextResponse } from 'next/server'
import { authorizeBrandConnect } from '@/lib/social/connect-auth'
import { getMetaAuthUrl, instagramEnabled } from '@/lib/social/meta'
import { META_COOKIE_PATH, META_STATE_COOKIE } from '@/lib/social/meta-connection'

export async function GET(request: NextRequest) {
  const brandId = request.nextUrl.searchParams.get('brandId')
  if (!brandId) {
    return NextResponse.json({ error: 'brandId is required' }, { status: 400 })
  }

  const auth = await authorizeBrandConnect(brandId)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status })
  }

  const back = (reason: string) =>
    NextResponse.redirect(
      new URL(`/brands/${brandId}?tab=social&meta=error&reason=${reason}`, process.env.NEXT_PUBLIC_APP_URL!),
    )
  if (!process.env.META_APP_ID || !process.env.META_APP_SECRET) return back('not_configured')
  if (request.nextUrl.searchParams.get('platform') === 'instagram' && !instagramEnabled()) {
    return back('instagram_unavailable')
  }

  const state = crypto.randomUUID()
  const response = NextResponse.redirect(
    getMetaAuthUrl(state, `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/meta/callback`),
  )
  response.cookies.set(META_STATE_COOKIE, JSON.stringify({ state, brandId }), {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: 600,
    path: META_COOKIE_PATH,
  })
  return response
}
