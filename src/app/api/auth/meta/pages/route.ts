import { NextRequest, NextResponse } from 'next/server'
import { authorizeBrandConnect } from '@/lib/social/connect-auth'
import { getPages } from '@/lib/social/meta'
import {
  META_COOKIE_PATH,
  META_PENDING_COOKIE,
  openPending,
  saveMetaConnection,
} from '@/lib/social/meta-connection'

const RESTART = 'This Facebook connection has expired. Please start it again.'

/** The pending connection, once the caller is confirmed as allowed to finish it. */
async function loadPending(request: NextRequest) {
  const pending = openPending(request.cookies.get(META_PENDING_COOKIE)?.value)
  if (!pending) return { error: NextResponse.json({ error: RESTART }, { status: 404 }) }
  const auth = await authorizeBrandConnect(pending.brandId)
  if (!auth.ok) return { error: NextResponse.json({ error: auth.message }, { status: auth.status }) }
  return { pending, auth }
}

/** GET — the Pages to choose from. Display fields only, never access tokens. */
export async function GET(request: NextRequest) {
  try {
    const { pending, error } = await loadPending(request)
    if (error) return error
    const pages = await getPages(pending.token)
    return NextResponse.json({
      brandId: pending.brandId,
      pages: pages.map((page) => ({ id: page.id, name: page.name, picture: page.avatarUrl })),
    })
  } catch (error) {
    console.error('[meta] Page list failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Could not load your Facebook Pages' }, { status: 502 })
  }
}

/** POST — connect the chosen Page. */
export async function POST(request: NextRequest) {
  try {
    const { pending, auth, error } = await loadPending(request)
    if (error) return error

    const { brandId, pageId } = (await request.json()) as { brandId?: string; pageId?: string }
    // The sealed cookie records which brand this login was for.
    if (brandId !== pending.brandId) {
      return NextResponse.json({ error: 'That connection was started for a different brand.' }, { status: 400 })
    }
    const page = (await getPages(pending.token)).find((p) => p.id === pageId)
    if (!page) return NextResponse.json({ error: 'Selected Page not found' }, { status: 404 })

    await saveMetaConnection({ orgId: auth.orgId, userId: auth.userId, pending, page })

    const response = NextResponse.json({ success: true })
    response.cookies.set(META_PENDING_COOKIE, '', { maxAge: 0, path: META_COOKIE_PATH })
    return response
  } catch (error) {
    console.error('[meta] Page selection failed:', error instanceof Error ? error.message : error)
    return NextResponse.json({ error: 'Could not connect this Page. Please try again.' }, { status: 500 })
  }
}
