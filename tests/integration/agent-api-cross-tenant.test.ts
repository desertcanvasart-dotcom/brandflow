/**
 * Cross-tenant check for the agent API: a key from org A must not read or
 * write org B's brands or content, even with org B's real ids in hand.
 *
 * WHY THIS IS NOT A tests/sql CHECK
 *   The agent routes run on the service role, which bypasses RLS. Their
 *   tenant boundary is application code — every query filtered on the org
 *   of the key (src/lib/agent-api/). A SQL assertion cannot exercise that,
 *   so this test calls the real route handlers directly, with forged ids,
 *   against a real Supabase stack, and then inspects the database.
 *
 * RUN (needs a running local stack; refuses anything else):
 *   supabase start
 *   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 \
 *   SUPABASE_SERVICE_ROLE_KEY=<local service_role key> \
 *   npm run test:agent-api
 *
 * Creates its own two orgs, users, brands and keys (prefix "xt-"), and
 * deletes them afterwards.
 */
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''
const IS_LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(SUPABASE_URL)
const skip = !IS_LOCAL || !process.env.SUPABASE_SERVICE_ROLE_KEY
  ? 'set NEXT_PUBLIC_SUPABASE_URL (local stack only) and SUPABASE_SERVICE_ROLE_KEY'
  : false

// In CI a skipped isolation test is a silent pass; make it a failure there.
if (skip && process.env.AGENT_API_TEST_REQUIRED) {
  throw new Error(`Agent API cross-tenant test cannot run: ${skip}`)
}

describe('agent API cross-tenant isolation', { skip }, () => {
  // Loaded lazily so a skipped run never touches app modules.
  let supabaseAdmin: typeof import('@/lib/supabase/admin').supabaseAdmin
  let batchPOST: typeof import('@/app/api/agent/v1/brands/[id]/content/batch/route').POST
  let contentGET: typeof import('@/app/api/agent/v1/brands/[id]/content/route').GET
  let contextGET: typeof import('@/app/api/agent/v1/brands/[id]/context/route').GET
  let brandsGET: typeof import('@/app/api/agent/v1/brands/route').GET
  let contentPATCH: typeof import('@/app/api/agent/v1/content/[id]/route').PATCH

  const run = randomUUID().slice(0, 8)
  const ids = {
    orgA: randomUUID(), orgB: randomUUID(),
    brandA: randomUUID(), brandB: randomUUID(),
    projectB: randomUUID(), taskB: randomUUID(), contentB: randomUUID(),
    userA: '', userB: '',
  }
  let keyA = ''
  let keyB = ''

  const call = <P,>(handler: (req: Request, ctx: { params: Promise<P> }) => Promise<Response>, params: P, init: {
    key: string
    method?: string
    url?: string
    body?: unknown
  }) =>
    handler(
      new Request(init.url ?? 'http://test/api/agent/v1/x', {
        method: init.method ?? 'GET',
        headers: { authorization: `Bearer ${init.key}`, 'content-type': 'application/json' },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      }),
      { params: Promise.resolve(params) },
    )

  async function orgBSnapshot() {
    const { data: projects } = await supabaseAdmin.from('projects').select('id').eq('organization_id', ids.orgB)
    const projectIds = (projects ?? []).map((p) => p.id)
    const { data: tasks } = await supabaseAdmin.from('tasks').select('id, status, title').in('project_id', projectIds)
    const { data: content } = await supabaseAdmin.from('content_items').select('id, body, hashtags, metadata').eq('id', ids.contentB).single()
    const { count: versions } = await supabaseAdmin
      .from('content_versions').select('id', { count: 'exact', head: true }).eq('content_item_id', ids.contentB)
    return JSON.stringify({ projectIds: projectIds.sort(), tasks, content, versions })
  }

  before(async () => {
    ;({ supabaseAdmin } = await import('@/lib/supabase/admin'))
    ;({ POST: batchPOST } = await import('@/app/api/agent/v1/brands/[id]/content/batch/route'))
    ;({ GET: contentGET } = await import('@/app/api/agent/v1/brands/[id]/content/route'))
    ;({ GET: contextGET } = await import('@/app/api/agent/v1/brands/[id]/context/route'))
    ;({ GET: brandsGET } = await import('@/app/api/agent/v1/brands/route'))
    ;({ PATCH: contentPATCH } = await import('@/app/api/agent/v1/content/[id]/route'))
    const { generateApiKey } = await import('@/lib/api-keys')

    for (const side of ['A', 'B'] as const) {
      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email: `xt-${run}-${side.toLowerCase()}@test.local`,
        email_confirm: true,
      })
      if (error || !data.user) throw error ?? new Error('createUser failed')
      ids[`user${side}`] = data.user.id
    }

    const must = <T,>(r: { error: { message: string } | null; data?: T }) => {
      if (r.error) throw new Error(r.error.message)
      return r.data
    }
    must(await supabaseAdmin.from('organizations').insert([
      { id: ids.orgA, name: `XT A ${run}`, slug: `xt-a-${run}` },
      { id: ids.orgB, name: `XT B ${run}`, slug: `xt-b-${run}` },
    ]))
    must(await supabaseAdmin.from('organization_members').insert([
      { organization_id: ids.orgA, user_id: ids.userA, role: 'admin', display_name: 'XT Admin A', is_active: true },
      { organization_id: ids.orgB, user_id: ids.userB, role: 'admin', display_name: 'XT Admin B', is_active: true },
    ]))
    must(await supabaseAdmin.from('brands').insert([
      { id: ids.brandA, organization_id: ids.orgA, name: 'XT Brand A', slug: `xt-brand-${run}` },
      // Same slug in org B on purpose: nothing may resolve brands by slug across orgs.
      { id: ids.brandB, organization_id: ids.orgB, name: 'XT Brand B', slug: `xt-brand-${run}` },
    ]))
    must(await supabaseAdmin.from('projects').insert({
      id: ids.projectB, organization_id: ids.orgB, brand_id: ids.brandB, type: 'content_ops',
      name: 'XT B project', slug: `xt-b-project-${run}`, status: 'active', created_by: ids.userB,
    }))
    must(await supabaseAdmin.from('tasks').insert({
      id: ids.taskB, project_id: ids.projectB, title: 'XT B post', status: 'in_review', created_by: ids.userB,
    }))
    must(await supabaseAdmin.from('content_items').insert({
      id: ids.contentB, task_id: ids.taskB, platform: 'instagram', body: 'Org B original copy', hashtags: ['#b'],
      metadata: { source: 'agent', batchLabel: 'B batch' },
    }))

    const a = generateApiKey()
    const b = generateApiKey()
    keyA = a.rawKey
    keyB = b.rawKey
    const scopes = ['content:read', 'content:write', 'brand:read', 'kb:read']
    must(await supabaseAdmin.from('api_keys').insert([
      { organization_id: ids.orgA, created_by: ids.userA, name: 'xt-a', key_prefix: a.keyPrefix, key_hash: a.keyHash, scopes },
      { organization_id: ids.orgB, created_by: ids.userB, name: 'xt-b', key_prefix: b.keyPrefix, key_hash: b.keyHash, scopes },
    ]))
  })

  after(async () => {
    if (!supabaseAdmin) return
    await supabaseAdmin.from('organizations').delete().in('id', [ids.orgA, ids.orgB])
    for (const id of [ids.userA, ids.userB]) if (id) await supabaseAdmin.auth.admin.deleteUser(id)
  })

  // ── Control: the fixture is real, so a 404 below means isolation ──

  test('control: org B key reads its own content', async () => {
    const res = await call(contentGET, { id: ids.brandB }, { key: keyB })
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.deepEqual(body.items.map((i: { id: string }) => i.id), [ids.contentB])
  })

  // ── Reads ──

  test('GET /brands with key A lists only org A brands', async () => {
    const res = await call(brandsGET, {}, { key: keyA })
    assert.equal(res.status, 200)
    const { brands } = await res.json()
    assert.deepEqual(brands.map((b: { id: string }) => b.id), [ids.brandA])
  })

  test('GET /brands/:orgB-brand/content with key A is 404', async () => {
    const res = await call(contentGET, { id: ids.brandB }, { key: keyA })
    assert.equal(res.status, 404)
  })

  test('GET /brands/:orgB-brand/context with key A is 404', async () => {
    const res = await call(contextGET, { id: ids.brandB }, { key: keyA, url: 'http://test/x?q=anything' })
    assert.equal(res.status, 404)
  })

  // ── Writes ──

  test('POST batch to org B brand with key A is 404 and writes nothing in org B', async () => {
    const before = await orgBSnapshot()
    const res = await call(batchPOST, { id: ids.brandB }, {
      key: keyA,
      method: 'POST',
      body: {
        batchLabel: 'forged',
        items: [{ platform: 'instagram', title: 'forged', body: 'forged', proposedDate: '2026-12-01', mediaBrief: 'x' }],
      },
    })
    assert.equal(res.status, 404)
    assert.equal(await orgBSnapshot(), before, 'org B data changed')
    const { count } = await supabaseAdmin
      .from('projects').select('id', { count: 'exact', head: true }).eq('brand_id', ids.brandB).eq('is_standing', true)
    assert.equal(count, 0, 'a standing project was created for org B')
  })

  test('an org id smuggled into the batch body is ignored: the batch lands in the key\'s org', async () => {
    const res = await call(batchPOST, { id: ids.brandA }, {
      key: keyA,
      method: 'POST',
      body: {
        batchLabel: 'smuggled',
        organizationId: ids.orgB,
        organization_id: ids.orgB,
        items: [{ platform: 'instagram', title: 't', body: 'b', proposedDate: '2026-12-01', mediaBrief: 'x', organization_id: ids.orgB }],
      },
    })
    assert.equal(res.status, 201)
    const { projectId } = await res.json()
    const { data: project } = await supabaseAdmin.from('projects').select('organization_id, brand_id').eq('id', projectId).single()
    assert.deepEqual(project, { organization_id: ids.orgA, brand_id: ids.brandA })
  })

  test('PATCH org B content item with key A is 404 and leaves it unchanged', async () => {
    const before = await orgBSnapshot()
    const res = await call(contentPATCH, { id: ids.contentB }, {
      key: keyA,
      method: 'PATCH',
      body: { body: 'hijacked', hashtags: ['#a'], metadata: { notes: 'hijacked' } },
    })
    assert.equal(res.status, 404)
    assert.equal(await orgBSnapshot(), before, 'org B data changed')
  })
})
