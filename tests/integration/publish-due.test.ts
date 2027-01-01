/**
 * Scheduled publishing against a real local database, with only Facebook faked.
 * Same setup as agent-api-cross-tenant.test.ts.
 */
import { after, before, beforeEach, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import type { Database } from '@/types/database'

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const ready = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(URL_) && !!process.env.SUPABASE_SERVICE_ROLE_KEY
const skip = ready ? false : 'needs a local Supabase stack: URL and service role key'
if (skip && process.env.AGENT_API_TEST_REQUIRED) throw new Error(`Scheduled publishing test cannot run: ${skip}`)

const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString()

describe('scheduled publishing', { skip }, () => {
  let admin: typeof import('@/lib/supabase/admin').supabaseAdmin
  let publishDuePosts: typeof import('@/lib/social/publish-due').publishDuePosts
  const run = randomUUID().slice(0, 8)
  const ids = { org: randomUUID(), brand: randomUUID(), project: randomUUID() }
  const users: Record<string, string> = {}
  const realFetch = globalThis.fetch
  let messages: string[] = []
  let facebook: () => Promise<Response>
  const ok = async () => new Response(JSON.stringify({ id: 'PAGE_1' }), { status: 200 })
  const refuse = async () => new Response(JSON.stringify({ error: { message: 'Try later' } }), { status: 500 })
  const must = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message) }

  before(async () => {
    ;({ supabaseAdmin: admin } = await import('@/lib/supabase/admin'))
    ;({ publishDuePosts } = await import('@/lib/social/publish-due'))
    must(await admin.from('organizations').insert({ id: ids.org, name: `PD ${run}`, slug: `pd-${run}` }))
    for (const role of ['manager', 'creator'] as const) {
      const { data, error } = await admin.auth.admin.createUser({ email: `pd-${run}-${role}@test.local`, password: randomUUID(), email_confirm: true })
      if (error) throw error
      users[role] = data.user.id
      must(await admin.from('organization_members').insert({ organization_id: ids.org, user_id: data.user.id, role, display_name: role, is_active: true }))
    }
    must(await admin.from('brands').insert({ id: ids.brand, organization_id: ids.org, name: 'PD', slug: `pd-${run}` }))
    must(await admin.from('projects').insert({
      id: ids.project, organization_id: ids.org, brand_id: ids.brand, type: 'content_ops', name: 'PD',
      slug: `pd-${run}`, status: 'active', created_by: users.manager,
    }))
    must(await admin.from('social_connections').insert({
      organization_id: ids.org, brand_id: ids.brand, platform: 'facebook', access_token: 'user-token',
      page_access_token: 'page-token', platform_user_id: 'u', platform_page_id: 'PAGE',
    }))
    globalThis.fetch = async (input, init) => {
      const url = String(input instanceof Request ? input.url : input)
      if (!url.startsWith('https://graph.facebook.com/')) return realFetch(input, init)
      messages.push(JSON.parse(String(init?.body)).message)
      return facebook()
    }
  })
  beforeEach(() => { messages = []; facebook = ok })
  after(async () => {
    globalThis.fetch = realFetch
    if (!admin) return
    await admin.from('organizations').delete().eq('id', ids.org)
    for (const id of Object.values(users)) await admin.auth.admin.deleteUser(id)
  })

  type Item = Partial<Database['public']['Tables']['content_items']['Insert']>
  async function post(items: Item[] = [{}], task: Partial<Database['public']['Tables']['tasks']['Insert']> = {}) {
    const id = randomUUID()
    must(await admin.from('tasks').insert({
      id, project_id: ids.project, title: 't', status: 'scheduled', assignee_id: users.creator, created_by: users.manager, ...task,
    }))
    const itemIds: string[] = []
    for (const extra of items) {
      const itemId = randomUUID()
      itemIds.push(itemId)
      must(await admin.from('content_items').insert({ id: itemId, task_id: id, platform: 'facebook', body: id, scheduled_at: ago(1), ...extra }))
    }
    return { task: id, items: itemIds }
  }
  async function state(p: { task: string }) {
    const { data: t } = await admin.from('tasks').select('status').eq('id', p.task).single()
    const { data: c } = await admin.from('content_items').select('published_at, scheduled_at').eq('task_id', p.task).order('created_at')
    return { status: t!.status, items: c!.map((i) => (i.published_at ? 'published' : i.scheduled_at ? 'dated' : 'undated')) }
  }
  const sends = (p: { task: string }) => messages.filter((m) => m === p.task).length
  async function told(p: { task: string }) {
    const { data } = await admin.from('notifications').select('user_id, title, type').contains('metadata', { task_id: p.task })
    return data ?? []
  }
  /** Move past failures back in time, together with the schedule they belong to. */
  async function wait(p: { items: string[] }, minutes: number) {
    const { data: logs } = await admin.from('publish_log').select('id, attempted_at').in('content_item_id', p.items)
    for (const l of logs!) must(await admin.from('publish_log').update({ attempted_at: new Date(Date.parse(l.attempted_at!) - minutes * 60_000).toISOString() }).eq('id', l.id))
    const { data: items } = await admin.from('content_items').select('id, scheduled_at').in('id', p.items)
    for (const i of items!) if (i.scheduled_at) must(await admin.from('content_items').update({ scheduled_at: new Date(Date.parse(i.scheduled_at) - minutes * 60_000).toISOString() }).eq('id', i.id))
  }

  test('publishes what is due and approved, and nothing else', async () => {
    const due = await post()
    const future = await post([{ scheduled_at: ago(-60) }])
    const inReview = await post([{}], { status: 'in_review' })
    await publishDuePosts()
    assert.deepEqual(await state(due), { status: 'published', items: ['published'] })
    assert.deepEqual(await state(future), { status: 'scheduled', items: ['dated'] })
    assert.deepEqual(await state(inReview), { status: 'in_review', items: ['dated'] })
    assert.deepEqual(messages, [due.task])
    assert.deepEqual((await told(due)).map((n) => [n.user_id, n.type]), [[users.creator, 'social_published']])
  })

  test('runs at the same moment post once', async () => {
    const p = await post()
    facebook = async () => { await new Promise((r) => setTimeout(r, 200)); return ok() }
    await Promise.all([publishDuePosts(), publishDuePosts(), publishDuePosts()])
    assert.equal(sends(p), 1)
    assert.equal((await state(p)).status, 'published')
  })

  test('a failing post is retried after 5 and 15 minutes, then stops and people are told once', async () => {
    const p = await post()
    facebook = refuse
    await publishDuePosts()
    await publishDuePosts()
    assert.equal(sends(p), 1)
    await wait(p, 6); await publishDuePosts(); await publishDuePosts()
    assert.equal(sends(p), 2)
    await wait(p, 6); await publishDuePosts()
    assert.equal(sends(p), 2, 'the second wait is longer')
    assert.deepEqual(await state(p), { status: 'scheduled', items: ['dated'] })
    assert.equal((await told(p)).length, 0)
    await wait(p, 10); await publishDuePosts()
    assert.equal(sends(p), 3)
    assert.deepEqual(await state(p), { status: 'approved', items: ['undated'] })
    await wait(p, 600); await publishDuePosts()
    assert.equal(sends(p), 3)
    assert.deepEqual((await told(p)).map((n) => n.user_id).sort(), [users.creator, users.manager].sort())

    // Scheduling it again starts a fresh count, even with a date before the old failures.
    await admin.from('content_items').update({ scheduled_at: ago(2000) }).eq('id', p.items[0])
    await admin.from('tasks').update({ status: 'scheduled' }).eq('id', p.task)
    await publishDuePosts()
    assert.deepEqual(await state(p), { status: 'scheduled', items: ['dated'] })
    facebook = ok
    await wait(p, 6); await publishDuePosts()
    assert.equal((await state(p)).status, 'published')
  })

  test('a post that cannot succeed, or may already be live, is not retried', async () => {
    const noAccount = await post([{ platform: 'linkedin' }])
    const video = await post([{ media_urls: ['https://cdn.test/a.mp4'] }])
    await publishDuePosts()
    for (const p of [noAccount, video]) {
      assert.deepEqual(await state(p), { status: 'approved', items: ['undated'] })
      assert.equal((await told(p)).length, 2)
    }
    const lost = await post()
    facebook = async () => { throw new TypeError('fetch failed', { cause: { code: 'ECONNRESET' } }) }
    await publishDuePosts()
    facebook = ok
    await wait(lost, 60); await publishDuePosts()
    assert.equal(sends(lost), 1)
    assert.equal((await state(lost)).status, 'approved')
  })

  test('a post the app cannot send stays scheduled for a person', async () => {
    const blog = await post([{ platform: 'blog' }])
    await publishDuePosts()
    assert.deepEqual(await state(blog), { status: 'scheduled', items: ['dated'] })
    assert.equal((await told(blog)).length, 0)
  })

  test('a task with several posts settles by what is left', async () => {
    const mixed = await post([{}, { platform: 'linkedin' }])
    const later = await post([{}, { scheduled_at: ago(-60) }])
    await publishDuePosts()
    assert.equal((await state(mixed)).status, 'approved')
    assert.deepEqual((await state(mixed)).items.sort(), ['published', 'undated'])
    assert.deepEqual(await state(later), { status: 'scheduled', items: ['published', 'dated'] })
  })

  test('an interrupted publish goes to a person, never out twice', async () => {
    const stuck = await post([{}], { status: 'publishing', updated_at: ago(20) })
    const busy = await post([{}], { status: 'publishing', updated_at: ago(2) })
    await publishDuePosts()
    await publishDuePosts()
    assert.deepEqual(await state(stuck), { status: 'approved', items: ['undated'] })
    assert.equal((await state(busy)).status, 'publishing')
    assert.equal(sends(stuck) + sends(busy), 0)
    assert.ok((await told(stuck)).length === 2 && (await told(stuck)).every((n) => n.title.startsWith('Check whether')))
  })
})
