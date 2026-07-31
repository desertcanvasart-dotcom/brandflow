import { type EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { siteOrigin } from '@/lib/site-url'

/**
 * Verifies a one-time token from an email we sent ourselves.
 *
 * Separate from /auth/callback, which handles the PKCE `?code=` flow used by
 * sign-ins the browser started. Links minted server-side (password recovery)
 * have no code verifier in the browser, so they carry a `token_hash` and are
 * exchanged with verifyOtp instead. Using the callback route for them would
 * fail the PKCE check.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const origin = siteOrigin(request)
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = searchParams.get('next') ?? '/projects'

  if (tokenHash && type) {
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash })
    if (!error) {
      // Only ever redirect within this app — `next` arrives from a link.
      const destination = next.startsWith('/') ? next : '/projects'
      return NextResponse.redirect(`${origin}${destination}`)
    }
  }

  return NextResponse.redirect(`${origin}/login?error=link_invalid`)
}
