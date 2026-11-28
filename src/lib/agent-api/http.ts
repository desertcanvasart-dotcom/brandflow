import { z } from 'zod/v4'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { agentAuthErrorResponse, resolveAgentKey, type AgentKey } from '@/lib/agent-auth'
import type { ApiKeyScope } from '@/lib/api-key-scopes'
import type { Database } from '@/types/database'

type BrandRow = Database['public']['Tables']['brands']['Row']

/**
 * Plumbing shared by every route under src/app/api/agent/v1.
 *
 * Every handler is wrapped in withAgentKey, which authenticates the bearer
 * key and enforces the route's scopes before the handler runs. Handlers use
 * supabaseAdmin (RLS does not apply), so EVERY query must filter on
 * key.orgId — the org from the key row, never one read from the request.
 */

export class AgentApiError extends Error {
  constructor(
    public readonly status: 400 | 404 | 409 | 422 | 500,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message)
  }
}

type RouteContext<P> = { params: Promise<P> }

export function withAgentKey<P = Record<string, never>>(
  scopes: readonly ApiKeyScope[],
  handler: (req: Request, key: AgentKey, params: P) => Promise<Response>,
) {
  return async (req: Request, ctx: RouteContext<P>): Promise<Response> => {
    let key: AgentKey
    try {
      key = await resolveAgentKey(req, scopes)
    } catch (err) {
      return agentAuthErrorResponse(err)
    }

    try {
      return await handler(req, key, await ctx.params)
    } catch (err) {
      if (err instanceof AgentApiError) {
        return Response.json(
          err.details === undefined ? { error: err.message } : { error: err.message, details: err.details },
          { status: err.status },
        )
      }
      console.error('[agent-api] Unhandled error:', err)
      return Response.json({ error: 'Internal error' }, { status: 500 })
    }
  }
}

/** Parse a JSON body against a zod schema, or throw a 400 with the issues. */
export async function parseJsonBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    throw new AgentApiError(400, 'Request body must be JSON')
  }
  const result = schema.safeParse(raw)
  if (!result.success) {
    throw new AgentApiError(400, 'Invalid request body', z.treeifyError(result.error))
  }
  return result.data
}

/** Parse URL query parameters against a zod schema, or throw a 400. */
export function parseQuery<T extends z.ZodType>(req: Request, schema: T): z.infer<T> {
  const params = Object.fromEntries(new URL(req.url).searchParams.entries())
  const result = schema.safeParse(params)
  if (!result.success) {
    throw new AgentApiError(400, 'Invalid query parameters', z.treeifyError(result.error))
  }
  return result.data
}

export const uuidParam = z.string().uuid()

/**
 * The brand, if it exists IN THE KEY'S ORG. A brand id from another
 * organization is reported exactly like a missing one, so a key cannot
 * discover which ids exist elsewhere.
 */
export async function requireOrgBrand(orgId: string, brandId: string): Promise<BrandRow> {
  if (!uuidParam.safeParse(brandId).success) throw new AgentApiError(404, 'Brand not found')
  const { data } = await supabaseAdmin
    .from('brands')
    .select('*')
    .eq('id', brandId)
    .eq('organization_id', orgId)
    .maybeSingle<BrandRow>()
  if (!data) throw new AgentApiError(404, 'Brand not found')
  return data
}
