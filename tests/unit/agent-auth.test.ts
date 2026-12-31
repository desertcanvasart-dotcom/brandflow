/**
 * Unit tests for resolveAgentKey (src/lib/agent-auth.ts). No database: the
 * key store, membership check, rate limiter and clock are fakes.
 *
 *   npm run test:unit
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  AgentAuthError,
  parseBearerKey,
  resolveAgentKey,
  type AgentKeyDeps,
  type StoredAgentKey,
} from '@/lib/agent-auth'
import { generateApiKey } from '@/lib/api-keys'

const ORG = '00000000-0000-4000-8000-0000000000aa'
const ADMIN = '00000000-0000-4000-8000-000000000001'

function setup(overrides: Partial<StoredAgentKey> = {}, depOverrides: Partial<AgentKeyDeps> = {}) {
  const { rawKey, keyHash } = generateApiKey()
  const row: StoredAgentKey = {
    id: 'key-1',
    organization_id: ORG,
    created_by: ADMIN,
    scopes: ['content:write', 'brand:read'],
    is_revoked: false,
    last_used_at: null,
    ...overrides,
  }
  const calls = { touched: [] as string[], lookedUp: [] as string[] }
  const deps: AgentKeyDeps = {
    async findKeyByHash(hash) {
      calls.lookedUp.push(hash)
      return hash === keyHash ? row : null
    },
    async isActiveMember(orgId, userId) {
      return orgId === ORG && userId === ADMIN
    },
    async touchLastUsed(id) {
      calls.touched.push(id)
    },
    rateLimit: () => ({ allowed: true, retryAfterMs: 0 }),
    now: () => Date.parse('2026-11-29T12:00:00Z'),
    ...depOverrides,
  }
  const req = (auth: string | null) =>
    new Request('http://test/api/agent/v1/brands', { headers: auth === null ? {} : { authorization: auth } })
  return { rawKey, row, deps, calls, req }
}

async function rejects(p: Promise<unknown>, status: number, match?: RegExp) {
  await assert.rejects(p, (err: unknown) => {
    assert.ok(err instanceof AgentAuthError, 'expected AgentAuthError')
    assert.equal(err.status, status)
    if (match) assert.match(err.message, match)
    return true
  })
}

// ── valid ───────────────────────────────────────────────────

test('valid key resolves to its own org, scopes and creator', async () => {
  const { rawKey, deps, req, calls } = setup()
  const key = await resolveAgentKey(req(`Bearer ${rawKey}`), ['content:write'], deps)
  assert.deepEqual(key, { keyId: 'key-1', orgId: ORG, scopes: ['content:write', 'brand:read'], createdBy: ADMIN })
  assert.deepEqual(calls.touched, ['key-1'], 'last_used_at touched on first use')
})

test('valid key: lowercase "bearer" is accepted', async () => {
  const { rawKey, deps, req } = setup()
  const key = await resolveAgentKey(req(`bearer ${rawKey}`), [], deps)
  assert.equal(key.orgId, ORG)
})

test('valid key: last_used_at is not rewritten within a minute', async () => {
  const { rawKey, deps, req, calls } = setup({ last_used_at: '2026-11-29T11:59:30Z' })
  await resolveAgentKey(req(`Bearer ${rawKey}`), [], deps)
  assert.deepEqual(calls.touched, [])
})

test('valid key: unknown scope strings in the row are ignored, not granted', async () => {
  const { rawKey, deps, req } = setup({ scopes: ['content:write', 'admin:all'] })
  const key = await resolveAgentKey(req(`Bearer ${rawKey}`), [], deps)
  assert.deepEqual(key.scopes, ['content:write'])
})

// ── revoked / unknown ───────────────────────────────────────

test('revoked key is refused with 401', async () => {
  const { rawKey, deps, req, calls } = setup({ is_revoked: true })
  await rejects(resolveAgentKey(req(`Bearer ${rawKey}`), [], deps), 401, /invalid or revoked/i)
  assert.deepEqual(calls.touched, [], 'a refused key is never touched')
})

test('unknown key gets the same answer as a revoked one', async () => {
  const { deps, req } = setup()
  const other = generateApiKey().rawKey
  await rejects(resolveAgentKey(req(`Bearer ${other}`), [], deps), 401, /invalid or revoked/i)
})

// ── malformed ───────────────────────────────────────────────

for (const [name, header] of [
  ['no header', null],
  ['empty header', ''],
  ['no Bearer prefix', 'KEY'],
  ['Basic scheme', 'Basic dXNlcjpwYXNz'],
  ['wrong prefix', `Bearer sk_live_${'a'.repeat(64)}`],
  ['too short', 'Bearer ab_live_abc123'],
  ['uppercase hex', `Bearer ab_live_${'A'.repeat(64)}`],
  ['trailing junk', `Bearer ab_live_${'a'.repeat(64)} extra`],
] as const) {
  test(`malformed (${name}) is refused with 401 before any lookup`, async () => {
    const { deps, req, calls } = setup()
    const header_ = name === 'no Bearer prefix' ? generateApiKey().rawKey : header
    await rejects(resolveAgentKey(req(header_), [], deps), 401, /malformed/i)
    assert.deepEqual(calls.lookedUp, [], 'no database lookup for a malformed key')
  })
}

test('parseBearerKey returns the key only for a well-formed bearer header', () => {
  const { rawKey } = generateApiKey()
  assert.equal(parseBearerKey(`Bearer ${rawKey}`), rawKey)
  assert.equal(parseBearerKey(`Bearer ${rawKey}x`), null)
  assert.equal(parseBearerKey(null), null)
})

// ── the other refusals ──────────────────────────────────────

test('key with no scopes (pre-048) is refused with 403', async () => {
  const { rawKey, deps, req } = setup({ scopes: [] })
  await rejects(resolveAgentKey(req(`Bearer ${rawKey}`), [], deps), 403, /no scopes/i)
})

test('missing a required scope is refused with 403 naming it', async () => {
  const { rawKey, deps, req } = setup({ scopes: ['brand:read'] })
  await rejects(resolveAgentKey(req(`Bearer ${rawKey}`), ['content:write'], deps), 403, /content:write/)
})

test('key whose creator left the org is refused with 401', async () => {
  const { rawKey, deps, req } = setup({ created_by: '00000000-0000-4000-8000-000000000099' })
  await rejects(resolveAgentKey(req(`Bearer ${rawKey}`), [], deps), 401, /no longer a member/i)
})

test('rate-limited key gets 429 with a Retry-After in seconds', async () => {
  const { rawKey, deps, req } = setup({}, { rateLimit: () => ({ allowed: false, retryAfterMs: 12_400 }) })
  await assert.rejects(resolveAgentKey(req(`Bearer ${rawKey}`), [], deps), (err: unknown) => {
    assert.ok(err instanceof AgentAuthError)
    assert.equal(err.status, 429)
    assert.equal(err.retryAfterSeconds, 13)
    return true
  })
})
