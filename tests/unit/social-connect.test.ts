/** Facebook login state, the picker cookie, and who may connect a brand. */
import { afterEach, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { NextRequest } from 'next/server'
import { checkBrandConnect } from '@/lib/social/connect-auth'
import { getMetaAuthUrl, getMissingMetaScopes, getPages } from '@/lib/social/meta'
import { openPending, sealPending } from '@/lib/social/meta-connection'
import { GET as callback } from '@/app/api/auth/meta/callback/route'

const BRAND = '11111111-1111-4111-8111-111111111111'
const APP = 'https://app.test'
const realFetch = globalThis.fetch

beforeEach(() => {
  process.env.META_APP_ID = 'app-id'
  process.env.META_APP_SECRET = 'app-secret'
  process.env.NEXT_PUBLIC_APP_URL = APP
  process.env.EMAIL_ENCRYPTION_KEY = 'ab'.repeat(32)
  delete process.env.META_INSTAGRAM_ENABLED
})
afterEach(() => { globalThis.fetch = realFetch })

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 })

async function runCallback(query: string, cookie: object) {
  const res = await callback(new NextRequest(`${APP}/api/auth/meta/callback?${query}`, {
    headers: { cookie: `meta_oauth_state=${encodeURIComponent(JSON.stringify(cookie))}` },
  }))
  return new URL(res.headers.get('location')!)
}

test('the state Facebook echoes back is accepted by the callback', async () => {
  const state = crypto.randomUUID()
  const echoed = new URL(getMetaAuthUrl(state, `${APP}/cb`)).searchParams.get('state')!
  // No code: getting as far as no_code proves the state check passed.
  const to = await runCallback(new URLSearchParams({ state: echoed }).toString(), { state, brandId: BRAND })
  assert.equal(to.pathname, `/brands/${BRAND}`)
  assert.equal(to.searchParams.get('reason'), 'no_code')
})

test('a wrong or missing state is refused', async () => {
  for (const [query, cookie] of [
    ['state=other&code=c', { state: 'mine', brandId: BRAND }],
    ['code=c', { state: 'mine', brandId: BRAND }],
    ['state=undefined&code=c', { brandId: BRAND }],
  ] as const) {
    assert.equal((await runCallback(query, cookie)).searchParams.get('reason'), 'state_mismatch')
  }
})

test('a cookie cannot steer the redirect off the brand page', async () => {
  const to = await runCallback('state=s', { state: 's', brandId: '../../evil' })
  assert.equal(to.origin, APP)
  assert.equal(to.pathname, '/settings')
})

test('cancelling at Facebook is reported as a cancellation', async () => {
  const to = await runCallback('state=s&error=access_denied', { state: 's', brandId: BRAND })
  assert.equal(to.searchParams.get('reason'), 'cancelled')
})

test('Instagram scopes are only requested when enabled', () => {
  const scope = () => new URL(getMetaAuthUrl('s', APP)).searchParams.get('scope')!
  assert.equal(scope(), 'pages_show_list,pages_read_engagement,pages_manage_posts')
  process.env.META_INSTAGRAM_ENABLED = 'true'
  assert.match(scope(), /instagram_content_publish/)
})

test('a permission switched off at Facebook is detected', async () => {
  globalThis.fetch = async () => json({ data: [
    { permission: 'pages_show_list', status: 'granted' },
    { permission: 'pages_read_engagement', status: 'granted' },
    { permission: 'pages_manage_posts', status: 'declined' },
  ] })
  assert.deepEqual(await getMissingMetaScopes('t'), ['pages_manage_posts'])
})

test('every result page of Pages is read, with the token kept out of the URL', async () => {
  const urls: string[] = []
  globalThis.fetch = async (input) => {
    urls.push(String(input))
    return urls.length === 1
      ? json({ data: [{ id: '1', name: 'One', access_token: 'p1' }], paging: { cursors: { after: 'NEXT' }, next: 'x' } })
      : json({ data: [{ id: '2', name: 'Two', access_token: 'p2' }], paging: { cursors: { after: 'END' } } })
  }
  assert.deepEqual((await getPages('SECRET')).map((p) => p.id), ['1', '2'])
  assert.match(urls[1], /after=NEXT/)
  assert.ok(urls.every((u) => !u.includes('SECRET')))
})

test('the picker cookie is encrypted, tamper-proof and fits in a cookie', () => {
  const pending = { token: 'T'.repeat(300), tokenExpiresAt: null, brandId: BRAND, fbUserId: '1', fbUserName: 'N' }
  const sealed = sealPending(pending)
  assert.ok(sealed.length < 3000)
  assert.ok(!Buffer.from(sealed, 'base64').toString().includes('TTTT'))
  assert.deepEqual(openPending(sealed), pending)
  assert.equal(openPending((sealed[0] === 'A' ? 'B' : 'A') + sealed.slice(1)), null)
  assert.equal(openPending(undefined), null)
})

test('only an admin may connect, and only a brand of their own org', async () => {
  const user = (role: string, org?: string) => ({ id: 'u', app_metadata: { user_role: role, organization_id: org } })
  const inOrg = async (brand: string, org: string) => brand === BRAND && org === 'org-a'
  const reason = async (u: Parameters<typeof checkBrandConnect>[0]) => {
    const r = await checkBrandConnect(u, BRAND, inOrg)
    return r.ok ? r.orgId : r.reason
  }
  assert.equal(await reason(user('admin', 'org-a')), 'org-a')
  assert.equal(await reason(user('admin', 'org-b')), 'brand_not_found')
  assert.equal(await reason(user('manager', 'org-a')), 'not_admin')
  assert.equal(await reason(user('admin')), 'not_admin')
  assert.equal(await reason(null), 'signed_out')
})
