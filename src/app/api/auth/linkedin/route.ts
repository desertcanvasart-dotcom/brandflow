import { NextRequest, NextResponse } from 'next/server'
import { authorizeBrandConnect } from '@/lib/social/connect-auth'
import { getLinkedInAuthUrl } from '@/lib/social/linkedin'

export async function GET(request: NextRequest) {
  const brandId = request.nextUrl.searchParams.get('brandId')

  if (!brandId) {
    return NextResponse.json({ error: 'brandId is required' }, { status: 400 })
  }

  const auth = await authorizeBrandConnect(brandId)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status })
  }

  const state = crypto.randomUUID()
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/linkedin/callback`
  const authUrl = getLinkedInAuthUrl(state, redirectUri, brandId)

  const response = NextResponse.redirect(authUrl)

  response.cookies.set('linkedin_oauth_state', JSON.stringify({ state, brandId }), {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: 600,
    path: '/api/auth/linkedin',
  })

  return response
}
