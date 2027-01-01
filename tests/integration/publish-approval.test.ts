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

type Role = 'manager' | 'creator' | 'viewer' | 'client' | 'outsider'

describe('publishing needs approval', { skip }, () => {
  let admin: typeof import('@/lib/supabase/admin').supabaseAdmin
  const run = randomUUID().slice(0, 8)
  const ids = { org: randomUUID(), otherOrg: randomUUID(), brand: randomUUID(), otherBrand: randomUUID(), project: randomUUID() }
  const users = {} as Record<Role, { id: string; client: SupabaseClient<Database> }>
  const realFetch = globalThis.fetch
  let posts: string[] = []
  let bodies: unknown[] = []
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
    const { portalRouter } = await import('@/trpc/routers/portal')
    const factory = createCallerFactory(createTRPCRouter({
      social: socialRouter, content: contentRouter, calendar: calendarRouter, task: taskRouter, notification: notificationRouter, portal: portalRouter,
    }))

    const must = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message) }
    must(await admin.from('organizations').insert([
      { id: ids.org, name: `PA ${run}`, slug: `pa-${run}` },
      { id: ids.otherOrg, name: `PB ${run}`, slug: `pb-${run}` },
    ]))
    // The client belongs to no agency; the outsider manages a different one.
    const orgOf: Record<Role, string | null> = {
      manager: ids.org, creator: ids.org, viewer: ids.org, client: null, outsider: ids.otherOrg,
    }
    for (const role of ['manager', 'creator', 'viewer', 'client', 'outsider'] as const) {
      const org = orgOf[role]
      const memberRole = role === 'outsider' ? 'manager' : role
      const email = `pa-${run}-${role}@test.local`
      const password = randomUUID()
      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, app_metadata: org ? { organization_id: org, user_role: memberRole } : {},
      })
      if (error) throw error
      if (org) must(await admin.from('organization_members').insert({
        organization_id: org, user_id: data.user.id, role: memberRole, display_name: role, is_active: true,
      }))
      const client = createClient<Database>(URL_, ANON, { auth: { persistSession: false } })
      const signIn = await client.auth.signInWithPassword({ email, password })
      if (signIn.error) throw signIn.error
      users[role] = { id: data.user.id, client }
    }
    must(await admin.from('brands').insert([
      { id: ids.brand, organization_id: ids.org, name: 'PA', slug: `pa-${run}` },
      { id: ids.otherBrand, organization_id: ids.otherOrg, name: 'PB', slug: `pb-${run}` },
    ]))
    must(await admin.from('client_access').insert({
      user_id: users.client.id, brand_id: ids.brand,
    }))
    must(await admin.from('projects').insert({
      id: ids.project, organization_id: ids.org, brand_id: ids.brand, type: 'content_ops', name: 'PA',
      slug: `pa-${run}`, status: 'active', created_by: users.manager.id,
    }))
    must(await admin.from('social_connections').insert({
      organization_id: ids.org, brand_id: ids.brand, platform: 'facebook', access_token: 'user-token',
      page_access_token: 'page-token', platform_user_id: 'u', platform_page_id: 'PAGE',
    }))

    const org = (role: Role) => (role === 'client' ? undefined : role === 'outsider' ? 'manager' : role)
    caller = (role) => factory({
      supabase: users[role].client,
      user: { id: users[role].id } as never,
      orgId: orgOf[role] ?? undefined, userRole: org(role), isSuperAdmin: false,
    })
    globalThis.fetch = async (input, init) => {
      const url = String(input instanceof Request ? input.url : input)
      if (!url.startsWith('https://graph.facebook.com/')) return realFetch(input, init)
      posts.push(url)
      bodies.push(JSON.parse(String(init?.body)))
      return facebookReply()
    }
  })

  beforeEach(() => {
    posts = []
    bodies = []
    facebookReply = async () => new Response(JSON.stringify({ id: 'PAGE_1' }), { status: 200 })
  })

  after(async () => {
    globalThis.fetch = realFetch
    if (!admin) return
    await admin.from('organizations').delete().in('id', [ids.org, ids.otherOrg])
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

  // ── Client approvals ──

  const titles = async (task: string) => {
    const { data } = await admin.from('notifications').select('user_id, title, body').contains('metadata', { task_id: task })
    return data ?? []
  }

  test('a client sees the post, as text and without internal notes', async () => {
    const p = await post('client_review')
    const other = await post('in_review')
    await admin.from('content_items').update({
      body: '<p>First</p><p>Tom &amp; Jerry</p>', hashtags: ['#a'], media_urls: ['https://x.test/1.jpg'],
      metadata: { notes: 'client is difficult' },
    }).eq('id', p.item)
    const queue = await caller('client').portal.getContentQueue({ brandId: ids.brand })
    const mine = queue.find((t: { id: string }) => t.id === p.task)
    assert.deepEqual(mine.content_items, [{
      id: p.item, platform: 'facebook', text: 'First\n\nTom & Jerry', hashtags: ['#a'], mediaUrls: ['https://x.test/1.jpg'],
    }])
    assert.ok(!JSON.stringify(queue).includes('difficult'))
    assert.ok(!queue.some((t: { id: string }) => t.id === other.task))
    await assert.rejects(caller('outsider').portal.getContentQueue({ brandId: ids.brand }), /No access/)
  })

  test('a client approval is saved, the agency is told, and the post can go out', async () => {
    const p = await post('client_review')
    await caller('client').portal.approve({ taskId: p.task, comment: ' Lovely ' })
    assert.equal((await state(p)).status, 'approved')
    const { data: comments } = await admin.from('comments').select('body, author_id, is_internal').eq('task_id', p.task)
    assert.deepEqual(comments, [{ body: 'Lovely', author_id: users.client.id, is_internal: false }])
    const told = await titles(p.task)
    assert.deepEqual(told.map((n) => n.user_id).sort(), [users.creator.id, users.manager.id].sort())
    assert.ok(told.every((n) => n.title.startsWith('Client approved') && n.body === 'Lovely'))
    await caller('manager').social.publishNow({ contentItemId: p.item })
    assert.equal((await state(p)).status, 'published')
  })

  test('requested changes are saved with the comment', async () => {
    const p = await post('client_review')
    await caller('client').portal.requestChanges({ taskId: p.task, comment: 'Wrong date' })
    assert.equal((await state(p)).status, 'in_progress')
    assert.ok((await titles(p.task)).every((n) => n.title.startsWith('Client requested changes') && n.body === 'Wrong date'))
    const { count } = await admin.from('comments').select('id', { count: 'exact', head: true }).eq('task_id', p.task)
    assert.equal(count, 1)
  })

  test('a client can only decide what they were asked about', async () => {
    for (const status of ['in_review', 'scheduled', 'published'] as const) {
      const p = await post(status)
      await assert.rejects(caller('client').portal.approve({ taskId: p.task }), /no longer waiting/)
      await assert.rejects(caller('client').portal.requestChanges({ taskId: p.task, comment: 'x' }), /no longer waiting/)
      assert.equal((await state(p)).status, status)
    }
    const p = await post('client_review')
    for (const role of ['outsider', 'creator'] as const) {
      await assert.rejects(caller(role).portal.approve({ taskId: p.task }), /not found/)
    }
    // A client set up to comment only.
    await admin.from('client_access').update({ permissions: { can_approve: false } }).eq('user_id', users.client.id)
    await assert.rejects(caller('client').portal.approve({ taskId: p.task }), /not approve/)
    await admin.from('client_access').update({ permissions: { can_approve: true } }).eq('user_id', users.client.id)
    assert.equal((await state(p)).status, 'client_review')
  })

  test('a manager cannot grant or revoke access to another agency\'s brand', async () => {
    const email = `pa-${run}-outsider@test.local`
    await assert.rejects(caller('outsider').portal.grantAccess({ brandId: ids.brand, email }), /Brand not found/)
    const { data: grant } = await admin.from('client_access').select('id').eq('user_id', users.client.id).single()
    await assert.rejects(caller('outsider').portal.revokeAccess({ accessId: grant!.id }), /Brand not found/)
    const { count } = await admin.from('client_access').select('id', { count: 'exact', head: true }).eq('brand_id', ids.brand)
    assert.equal(count, 1)
    await caller('outsider').portal.grantAccess({ brandId: ids.otherBrand, email })
  })

  // ── Edits after approval ──

  test('a creator editing a scheduled post sends it back to review', async () => {
    const p = await post('approved')
    await caller('creator').content.schedule({ contentItemId: p.item, scheduledAt: TOMORROW })
    const same = await caller('creator').content.update({ id: p.item, body: 'Hello' })
    assert.equal(same.sentBackToReview, false)
    assert.equal((await state(p)).status, 'scheduled')

    const saved = await caller('creator').content.update({ id: p.item, body: 'Rewritten' })
    assert.equal(saved.sentBackToReview, true)
    assert.deepEqual(await state(p), { status: 'in_review', published: false, dated: false })
    assert.deepEqual((await titles(p.task)).map((n) => n.user_id), [users.manager.id])
    await assert.rejects(caller('creator').social.publishNow({ contentItemId: p.item }), /needs approval/)
  })

  test('images and hashtags saved in the editor reach Facebook, and changing them reopens review', async () => {
    const p = await post('in_review')
    const mediaUrls = ['https://cdn.test/1.jpg', 'https://cdn.test/2.png']
    await caller('creator').content.update({ id: p.item, body: '<p>One</p><p>Two</p>', mediaUrls, hashtags: ['#Aswan'] })
    await caller('manager').content.approve({ contentItemIds: [p.item] })

    const removed = await caller('creator').content.update({ id: p.item, mediaUrls: [mediaUrls[0]] })
    assert.equal(removed.sentBackToReview, true)
    await caller('creator').content.update({ id: p.item, mediaUrls })
    await caller('manager').content.approve({ contentItemIds: [p.item] })
    const retagged = await caller('creator').content.update({ id: p.item, hashtags: ['#Aswan', '#Nile'] })
    assert.equal(retagged.sentBackToReview, true)
    await caller('manager').content.approve({ contentItemIds: [p.item] })

    await caller('manager').social.publishNow({ contentItemId: p.item })
    assert.deepEqual(posts.map((u) => u.split('/').pop()), ['photos', 'photos', 'feed'])
    const sent = bodies.at(-1) as { message: string; attached_media: unknown[] }
    assert.equal(sent.message, 'One\n\nTwo\n\n#Aswan #Nile')
    assert.equal(sent.attached_media.length, 2)

    await assert.rejects(caller('manager').content.update({ id: p.item, mediaUrls: ['javascript:alert(1)'] }))
    await assert.rejects(caller('manager').content.update({ id: p.item, mediaUrls: Array(11).fill(mediaUrls[0]) }))
  })

  test('restoring an old version counts as an edit; a manager editing does not', async () => {
    const p = await post('approved')
    const byManager = await caller('manager').content.update({ id: p.item, body: 'Fixed typo' })
    assert.equal(byManager.sentBackToReview, false)
    assert.equal((await state(p)).status, 'approved')
    const { data: version } = await admin.from('content_versions').select('id').eq('content_item_id', p.item).single()
    const restored = await caller('creator').content.restoreVersion({ contentItemId: p.item, versionId: version!.id })
    assert.equal(restored.sentBackToReview, true)
    assert.equal((await state(p)).status, 'in_review')
  })

  test('a post with no platform cannot be approved in the Queue or scheduled', async () => {
    const bare = await post('in_review'), fine = await post('in_review')
    await admin.from('content_items').update({ platform: 'other' }).eq('id', bare.item)
    const result = await caller('manager').content.approve({ contentItemIds: [bare.item, fine.item] })
    assert.deepEqual(result, { approved: 1, skipped: 0, needsPlatform: 1 })
    assert.equal((await state(bare)).status, 'in_review')
    assert.equal((await state(fine)).status, 'approved')

    await admin.from('tasks').update({ status: 'approved' }).eq('id', bare.task)
    const when = { contentItemId: bare.item, scheduledAt: TOMORROW }
    await assert.rejects(caller('manager').content.schedule(when), /Choose a platform/)
    await assert.rejects(caller('manager').calendar.reschedule(when), /Choose a platform/)
    assert.deepEqual(await state(bare), { status: 'approved', published: false, dated: false })
    await caller('manager').content.update({ id: bare.item, platform: 'facebook' })
    await caller('manager').content.schedule(when)
    assert.equal((await state(bare)).status, 'scheduled')
  })

  test('a viewer cannot publish even an approved post', async () => {
    const p = await post('approved')
    await assert.rejects(caller('viewer').social.publishNow({ contentItemId: p.item }), /role cannot publish/)
    assert.equal(posts.length, 0)
  })
})
