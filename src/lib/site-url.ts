/**
 * The address this app is reachable at, for building redirects.
 *
 * `new URL(request.url).origin` is the obvious choice and the wrong one behind
 * a proxy. On Railway the container binds 0.0.0.0:8080, so a request that
 * arrived at https://agencybeats.com reconstructs as https://0.0.0.0:8080 —
 * and a redirect built from it sends the user to an address that does not
 * resolve. That broke every password reset and every Google sign-in in
 * production: the token verified correctly, then the browser was pointed at
 * nothing.
 *
 * NEXT_PUBLIC_APP_URL is already the canonical public address — it is what the
 * reset email itself is addressed to — so redirects are built from the same
 * source of truth as the links that lead here.
 */
export function siteOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (configured) return configured.replace(/\/+$/, '')

  // Unconfigured: trust the proxy's record of the public host before falling
  // back to the request's own view, which is the value that misleads.
  const forwardedHost = request.headers.get('x-forwarded-host')
  const host = forwardedHost ?? request.headers.get('host')
  if (host) {
    const proto = request.headers.get('x-forwarded-proto') ?? 'https'
    return `${proto}://${host}`
  }

  return new URL(request.url).origin
}
