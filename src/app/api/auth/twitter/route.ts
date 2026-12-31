import { NextRequest, NextResponse } from 'next/server'
import { authorizeBrandConnect } from '@/lib/social/connect-auth'
import { getTwitterAuthUrl, generateCodeVerifier } from '@/lib/social/twitter'

export async function GET(request: NextRequest) {
  const brandId = request.nextUrl.searchParams.get('brandId')

  if (!brandId) {
    return NextResponse.json({ error: 'brandId is required' }, { status: 400 })
  }

  const auth = await authorizeBrandConnect(brandId)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.message }, { status: auth.status })
  }

  // Generate CSRF state and PKCE code verifier
  const state = crypto.randomUUID()
  const codeVerifier = generateCodeVerifier()

  // Build auth URL (state is encoded as JSON with csrf + brandId inside getTwitterAuthUrl)
  const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/auth/twitter/callback`
  const authUrl = getTwitterAuthUrl(state, codeVerifier, redirectUri, brandId)

  // Store state + codeVerifier + brandId in cookie for validation in callback
  const response = NextResponse.redirect(authUrl)

  response.cookies.set('twitter_oauth_state', JSON.stringify({ state, brandId, codeVerifier }), {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: 300,
    path: '/api/auth/twitter',
  })

  return response
}
