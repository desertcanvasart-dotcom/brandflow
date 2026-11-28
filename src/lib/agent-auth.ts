import { supabaseAdmin } from '@/lib/supabase/admin'
import { rateLimit } from '@/lib/rate-limit'
import { API_KEY_PATTERN, hashApiKey } from '@/lib/api-keys'
import { isApiKeyScope, type ApiKeyScope } from '@/lib/api-key-scopes'

/**
 * Authentication for the agent API (src/app/api/agent/v1).
 *
 * THE KEY IS THE TENANT BOUNDARY. Every agent route runs on the service role,
 * so RLS does not protect it; what does is that each query filters on the
 * `orgId` returned here, which comes from the api_keys row the bearer token
 * hashes to — never from a URL, query string or request body.
 *
 * A key is refused when it is malformed, unknown, revoked, has no scopes
 * (every key created before migration 048), lacks a scope the route needs,
 * or when the admin who created it is no longer an active member of the
 * org: removing someone from the organization must also stop the keys they
 * issued, or a departed admin's agent would keep writing as them.
 */

export interface AgentKey {
  keyId: string
  orgId: string
  scopes: ApiKeyScope[]
  /** The admin who created the key. Used as created_by on rows the agent writes. */
  createdBy: string
}

export class AgentAuthError extends Error {
  constructor(
    public readonly status: 401 | 403 | 429,
    message: string,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message)
  }
}

/** 120 requests per minute per key. */
const RATE_LIMIT = 120
const RATE_WINDOW_MS = 60_000

/** last_used_at is touched at most this often per key, not on every request. */
const TOUCH_INTERVAL_MS = 60_000

/** Pulls the raw key out of `Authorization: Bearer <key>`, or null. Exported for tests. */
export function parseBearerKey(header: string | null): string | null {
  if (!header) return null
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header)
  if (!match) return null
  return API_KEY_PATTERN.test(match[1]) ? match[1] : null
}

/** A key row as resolveAgentKey needs it. */
export interface StoredAgentKey {
  id: string
  organization_id: string
  created_by: string
  scopes: string[]
  is_revoked: boolean
  last_used_at: string | null
}

/**
 * Everything resolveAgentKey touches outside itself. The default talks to the
 * database through the service role; tests pass fakes
 * (tests/unit/agent-auth.test.ts).
 */
export interface AgentKeyDeps {
  findKeyByHash(hash: string): Promise<StoredAgentKey | null>
  isActiveMember(orgId: string, userId: string): Promise<boolean>
  touchLastUsed(keyId: string): Promise<void>
  rateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterMs: number }
  now(): number
}

export const defaultAgentKeyDeps: AgentKeyDeps = {
  async findKeyByHash(hash) {
    const { data } = await supabaseAdmin
      .from('api_keys')
      .select('id, organization_id, created_by, scopes, is_revoked, last_used_at')
      .eq('key_hash', hash)
      .maybeSingle<StoredAgentKey>()
    return data ?? null
  },
  async isActiveMember(orgId, userId) {
    const { data } = await supabaseAdmin
      .from('organization_members')
      .select('user_id')
      .eq('organization_id', orgId)
      .eq('user_id', userId)
      .eq('is_active', true)
      .maybeSingle<{ user_id: string }>()
    return !!data
  },
  async touchLastUsed(keyId) {
    const { error } = await supabaseAdmin
      .from('api_keys')
      .update({ last_used_at: new Date().toISOString() })
      .eq('id', keyId)
    if (error) console.error('[agent-auth] Failed to touch last_used_at:', error.message)
  },
  rateLimit,
  now: () => Date.now(),
}

export async function resolveAgentKey(
  req: Request,
  requiredScopes: readonly ApiKeyScope[] = [],
  deps: AgentKeyDeps = defaultAgentKeyDeps,
): Promise<AgentKey> {
  const rawKey = parseBearerKey(req.headers.get('authorization'))
  if (!rawKey) {
    throw new AgentAuthError(401, 'Missing or malformed API key. Send Authorization: Bearer ab_live_…')
  }

  const key = await deps.findKeyByHash(hashApiKey(rawKey))

  // Unknown and revoked get the same answer, so a caller cannot probe
  // which keys once existed.
  if (!key || key.is_revoked) {
    throw new AgentAuthError(401, 'Invalid or revoked API key')
  }

  // Rate-limit before any further database work. In-memory and therefore
  // per instance (see src/lib/rate-limit.ts): with N instances the effective
  // ceiling is N × 120/min. Fine as abuse protection, not a hard quota.
  const limit = deps.rateLimit(`agent-key:${key.id}`, RATE_LIMIT, RATE_WINDOW_MS)
  if (!limit.allowed) {
    throw new AgentAuthError(429, 'Rate limit exceeded', Math.ceil(limit.retryAfterMs / 1000))
  }

  if (!(await deps.isActiveMember(key.organization_id, key.created_by))) {
    throw new AgentAuthError(401, 'This key was issued by someone who is no longer a member of the organization')
  }

  const scopes = (key.scopes ?? []).filter(isApiKeyScope)
  if (scopes.length === 0) {
    throw new AgentAuthError(403, 'This key has no scopes. Create a new key in Settings → API Keys and choose its scopes.')
  }
  const missing = requiredScopes.filter((s) => !scopes.includes(s))
  if (missing.length > 0) {
    throw new AgentAuthError(403, `This key is missing the required scope(s): ${missing.join(', ')}`)
  }

  if (!key.last_used_at || deps.now() - new Date(key.last_used_at).getTime() > TOUCH_INTERVAL_MS) {
    await deps.touchLastUsed(key.id)
  }

  return { keyId: key.id, orgId: key.organization_id, scopes, createdBy: key.created_by }
}

/** JSON error response for an AgentAuthError; rethrows anything else. */
export function agentAuthErrorResponse(err: unknown): Response {
  if (err instanceof AgentAuthError) {
    const headers: Record<string, string> = {}
    if (err.retryAfterSeconds !== undefined) headers['Retry-After'] = String(err.retryAfterSeconds)
    if (err.status === 401) headers['WWW-Authenticate'] = 'Bearer'
    return Response.json({ error: err.message }, { status: err.status, headers })
  }
  throw err
}
