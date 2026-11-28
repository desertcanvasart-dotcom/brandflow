import { type NextRequest, NextResponse } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

// `/auth/confirm` and `/reset-password` have to be reachable signed out —
// that is the entire point of a password reset.
const publicPaths = ['/login', '/signup', '/auth/callback', '/auth/confirm', '/forgot-password', '/reset-password', '/invite', '/docs', '/contact', '/about', '/privacy', '/terms', '/cookies', '/guide', '/']

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/webhooks') ||
    pathname.startsWith('/api/auth/figma') ||
    pathname.startsWith('/api/auth/google-calendar') ||
    pathname.startsWith('/api/cron') ||
    // The agent API authenticates with an API key, not a session (see
    // src/lib/agent-auth.ts); every route there must call resolveAgentKey.
    pathname.startsWith('/api/agent/') ||
    // Railway's health check runs unauthenticated. Behind the session gate it
    // gets a 307 to /login, which is not a passing check — no deploy would
    // ever be promoted.
    pathname === '/api/health' ||
    pathname.startsWith('/api/notifications/track') ||
    pathname.startsWith('/api/contact') ||
    pathname.startsWith('/api/newsletter') ||
    pathname.startsWith('/api/meet') ||
    pathname.startsWith('/meet') ||
    pathname.includes('.')
  ) {
    return NextResponse.next()
  }

  const { user, supabaseResponse } = await updateSession(request)

  // Allow public paths
  const isPublic = publicPaths.some(p => p === '/' ? pathname === '/' : pathname.startsWith(p))
  if (isPublic) {
    if (user && (pathname === '/login' || pathname === '/signup')) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
    return supabaseResponse
  }

  // Super admin paths: require auth + super admin flag
  if (pathname.startsWith('/super-admin')) {
    if (!user) {
      return NextResponse.redirect(new URL('/login?redirect=' + pathname, request.url))
    }
    const isSuperAdmin = user.app_metadata?.is_super_admin === true
    if (!isSuperAdmin) {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
    return supabaseResponse
  }

  // Portal paths
  if (pathname.startsWith('/portal')) {
    if (!user) {
      return NextResponse.redirect(new URL('/login?redirect=' + pathname, request.url))
    }
    return supabaseResponse
  }

  // Redirect unauthenticated users to login
  if (!user) {
    const redirectUrl = new URL('/login', request.url)
    redirectUrl.searchParams.set('redirect', pathname)
    return NextResponse.redirect(redirectUrl)
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
