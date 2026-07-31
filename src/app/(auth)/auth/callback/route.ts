import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { siteOrigin } from '@/lib/site-url'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const origin = siteOrigin(request)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/projects'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      // Only ever redirect within this app — `next` arrives from a link.
      const destination = next.startsWith('/') ? next : '/projects'
      return NextResponse.redirect(`${origin}${destination}`)
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`)
}
