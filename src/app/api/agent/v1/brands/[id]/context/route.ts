import { z } from 'zod/v4'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { buildAgentContext } from '@/lib/ai/agent-context'
import { parseQuery, requireOrgBrand, withAgentKey } from '@/lib/agent-api/http'

const querySchema = z.object({
  q: z.string().trim().min(1, 'q is required: what the agent is about to write').max(2000),
})

/**
 * GET /api/agent/v1/brands/:id/context?q= — scopes brand:read, kb:read
 *
 * Exactly the context string the app's own AI agents get: brand profile,
 * brand-scoped knowledge-base passages (plus agency-wide knowledge, never
 * another client's), recent content and feedback, and the brand strategy.
 * Built by buildAgentContext, not reimplemented. The brand is checked
 * against the key's org first, because the strategy layer looks up by
 * brand id alone.
 */
export const GET = withAgentKey<{ id: string }>(['brand:read', 'kb:read'], async (req, key, { id }) => {
  const brand = await requireOrgBrand(key.orgId, id)
  const { q } = parseQuery(req, querySchema)

  const context = await buildAgentContext({
    supabase: supabaseAdmin,
    orgId: key.orgId,
    brandId: brand.id,
    agentType: 'content_drafter',
    userQuery: q,
  })

  return Response.json({ brandId: brand.id, query: q, context })
})
