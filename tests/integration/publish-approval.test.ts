/**
 * Publish Now needs approval — through the real tRPC routers, signed-in
 * users and database, with only Facebook's API faked.
 *
 * Same setup as agent-api-cross-tenant.test.ts, plus the anon key:
 *   NEXT_PUBLIC_SUPABASE_URL (local only), SUPABASE_SERVICE_ROLE_KEY,
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 */
import { after, before, beforeEach, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''
const ready = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(URL_) && !!process.env.SUPABASE_SERVICE_ROLE_KEY && !!ANON
const skip = ready ? false : 'needs a local Supabase stack: URL, anon key and service role key'
if (skip && process.env.AGENT_API_TEST_REQUIRED) throw new Error(`Publish approval test cannot run: ${skip}`)

type Role = 'manager' | 'creator' | 'viewer'

describe('publishing needs approval', { skip }, () => {
  let admin: typeof import('@/lib/supabase/admin').supabaseAdmin
  const run = randomUUID().slice(0, 8)
  const ids = { org: randomUUID(), brand: randomUUID(), project: randomUUID() }
  const users = {} as Record<Role, { id: string; client: SupabaseClient<Database> }>
  const realFetch = globalThis.fetch
  let posts: string[] = []
  let facebookReply: () => Promise<Response>

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let caller: (role: Role) => any

  before(async () => {
    ;({ supabaseAdmin: admin } = await import('@/lib/supabase/admin'))
    const { createCallerFactory, createTRPCRouter } = await import('@/trpc/init')
    const { socialRouter } = await import('@/trpc/routers/social')
    const { contentRouter } = await import('@/trpc/routers/content')
    const { calendarRouter } = await import('@/trpc/routers/calendar')
    const { taskRouter } = await import('@/trpc/routers/task')
    const { notificationRouter } = await import('@/trpc/routers/notification')
    const factory = createCallerFactory(createTRPCRouter({
      social: socialRouter, content: contentRouter, calendar: calendarRouter, task: taskRouter, notification: notificationRouter,
    }))

    const must = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message) }
    must(await admin.from('organizations').insert({ id: ids.org, name: `PA ${run}`, slug: `pa-${run}` }))
    for (const role of ['manager', 'creator', 'viewer'] as const) {
      const email = `pa-${run}-${role}@test.local`
      const password = randomUUID()
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, app_metadata: { organization_id: ids.org, user_role: role },
      })
      if (error) throw error
      must(await admin.from('organization_members').insert({
        organization_id: ids.org, user_id: data.user.id, role, display_name: role, is_active: true,
      }))
      const client = createClient<Database>(URL_, ANON, { auth: { persistSession: false } })
      const signIn = await client.auth.signInWithPassword({ email, password })
      if (signIn.error) throw signIn.error
      users[role] = { id: data.user.id, client }
    }
    must(await admin.from('brands').insert({ id: ids.brand, organization_id: ids.org, name: 'PA', slug: `pa-${run}` }))
    must(await admin.from('projects').insert({
      id: ids.project, organization_id: ids.org, brand_id: ids.brand, type: 'content_ops', name: 'PA',
      slug: `pa-${run}`, status: 'active', created_by: users.manager.id,
    }))
    must(await admin.from('social_connections').insert({
      organization_id: ids.org, brand_id: ids.brand, platform: 'facebook', access_token: 'user-token',
      page_access_token: 'page-token', platform_user_id: 'u', platform_page_id: 'PAGE',
    }))

    caller = (role) => factory({
      supabase: users[role].client,
      user: { id: users[role].id } as never,
      orgId: ids.org, userRole: role, isSuperAdmin: false,
    })
    globalThis.fetch = async (input, init) => {
      const url = String(input instanceof Request ? input.url : input)
      if (!url.startsWith('https://graph.facebook.com/')) return realFetch(input, init)
      posts.push(url)
      return facebookReply()
    }
  })

  beforeEach(() => {
    posts = []
    facebookReply = async () => new Response(JSON.stringify({ id: 'PAGE_1' }), { status: 200 })
  })

  after(async () => {
    globalThis.fetch = realFetch
    if (!admin) return
    await admin.from('organizations').delete().eq('id', ids.org)
    for (const u of Object.values(users)) await admin.auth.admin.deleteUser(u.id)
  })

  async function post(status: Database['public']['Enums']['task_status']) {
    const task = randomUUID(), item = randomUUID()
    const t = await admin.from('tasks').insert({
      id: task, project_id: ids.project, title: 't', status, assignee_id: users.creator.id, created_by: users.manager.id,
    })
    const c = await admin.from('content_items').insert({ id: item, task_id: task, platform: 'facebook', body: 'Hello' })
    assert.ifError(t.error ?? c.error)
    return { task, item }
  }
  async function state({ task, item }: { task: string; item: string }) {
    const { data: t } = await admin.from('tasks').select('status').eq('id', task).single()
    const { data: c } = await admin.from('content_items').select('published_at, scheduled_at').eq('id', item).single()
    return { status: t!.status, published: !!c!.published_at, dated: !!c!.scheduled_at }
  }
  const TOMORROW = new Date(Date.now() + 86_400_000).toISOString()

  test('an unapproved post never reaches Facebook, even for a manager', async () => {
    for (const status of ['todo', 'in_progress', 'in_review', 'client_review'] as const) {
      const p = await post(status)
      for (const role of ['manager', 'creator'] as const) {
        await assert.rejects(caller(role).social.publishNow({ contentItemId: p.item }), /needs approval/)
      }
      assert.deepEqual(await state(p), { status, published: false, dated: false })
    }
    assert.equal(posts.length, 0)
  })

  test('scheduling and unscheduling cannot stand in for approval', async () => {
    const p = await post('in_review')
    await assert.rejects(caller('manager').content.schedule({ contentItemId: p.item, scheduledAt: TOMORROW }), /needs approval/)
    await assert.rejects(caller('manager').calendar.reschedule({ contentItemId: p.item, scheduledAt: TOMORROW }), /needs approval/)
    await assert.rejects(caller('manager').content.markPublished({ contentItemId: p.item }), /needs approval/)
    await caller('creator').content.unschedule({ contentItemId: p.item })
    assert.deepEqual(await state(p), { status: 'in_review', published: false, dated: false })
  })

  test('a creator cannot approve their own post by any route', async () => {
    const p = await post('in_review')
    const REFUSED = /Only a manager or admin can approve/
    await assert.rejects(caller('creator').task.update({ id: p.task, status: 'approved' }), REFUSED)
    await assert.rejects(caller('creator').task.reorder({ items: [{ id: p.task, status: 'scheduled', sortOrder: 0 }] }), REFUSED)
    await assert.rejects(caller('creator').content.approve({ contentItemIds: [p.item] }), /manager role/)
    // A notification the person wrote for themselves, naming the task.
    const forged = await users.creator.client.from('notifications').insert({
      organization_id: ids.org, user_id: users.creator.id, type: 'task_assigned', title: 'x',
      action_type: 'approve_task', action_payload: { task_id: p.task },
    }).select('id').single()
    assert.ifError(forged.error)
    const result = await caller('creator').notification.executeAction({ notificationId: forged.data!.id, actionType: 'approve_task' })
    assert.equal(result.success, false)
    assert.equal((await state(p)).status, 'in_review')
  })

  test('once a manager approves, a creator can schedule and publish it', async () => {
    const p = await post('in_review')
    assert.equal((await caller('manager').content.approve({ contentItemIds: [p.item] })).approved, 1)
    await caller('creator').content.schedule({ contentItemId: p.item, scheduledAt: TOMORROW })
    assert.equal((await state(p)).status, 'scheduled')
    const result = await caller('creator').social.publishNow({ contentItemId: p.item })
    assert.equal(result.platformPostId, 'PAGE_1')
    assert.equal(posts.length, 1)
    assert.match(posts[0], /\/PAGE\/feed$/)
    assert.deepEqual(await state(p), { status: 'published', published: true, dated: true })
    await assert.rejects(caller('creator').social.publishNow({ contentItemId: p.item }), /already been published/)
    assert.equal(posts.length, 1)
  })

  test('two clicks at once post once', async () => {
    const p = await post('approved')
    facebookReply = async () => {
      await new Promise((r) => setTimeout(r, 300))
      return new Response(JSON.stringify({ id: 'PAGE_2' }), { status: 200 })
    }
    const results = await Promise.allSettled([1, 2].map(() => caller('manager').social.publishNow({ contentItemId: p.item })))
    assert.deepEqual(results.map((r) => r.status).sort(), ['fulfilled', 'rejected'])
    assert.equal(posts.length, 1)
  })

  test('when Facebook refuses, the post keeps its approval and can be retried', async () => {
    const p = await post('scheduled')
    facebookReply = async () => new Response(JSON.stringify({ error: { message: 'Page is restricted' } }), { status: 400 })
    await assert.rejects(caller('manager').social.publishNow({ contentItemId: p.item }), /Page is restricted/)
    assert.deepEqual(await state(p), { status: 'scheduled', published: false, dated: false })
    const { data: log } = await admin.from('publish_log').select('id').eq('content_item_id', p.item).eq('status', 'failed').single()

    // Sent back to review since: retrying must not skip the new approval.
    await admin.from('tasks').update({ status: 'in_review' }).eq('id', p.task)
    await assert.rejects(caller('manager').social.retryPublish({ publishLogId: log!.id }), /needs approval/)
    await admin.from('tasks').update({ status: 'approved' }).eq('id', p.task)
    facebookReply = async () => new Response(JSON.stringify({ id: 'PAGE_3' }), { status: 200 })
    await caller('manager').social.retryPublish({ publishLogId: log!.id })
    assert.equal((await state(p)).status, 'published')
  })

  test('a viewer cannot publish even an approved post', async () => {
    const p = await post('approved')
    await assert.rejects(caller('viewer').social.publishNow({ contentItemId: p.item }), /role cannot publish/)
    assert.equal(posts.length, 0)
  })
})
