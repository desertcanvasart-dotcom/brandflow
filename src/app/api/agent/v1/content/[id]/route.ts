import { patchBodySchema, updateAgentContent } from '@/lib/agent-api/content'
import { AgentApiError, parseJsonBody, uuidParam, withAgentKey } from '@/lib/agent-api/http'

/**
 * PATCH /api/agent/v1/content/:id — scope content:write
 *
 * Edits body, hashtags or production-brief metadata while the item is still
 * in review. 409 once a person has approved it or moved it further.
 */
export const PATCH = withAgentKey<{ id: string }>(['content:write'], async (req, key, { id }) => {
  if (!uuidParam.safeParse(id).success) throw new AgentApiError(404, 'Content item not found')
  const patch = await parseJsonBody(req, patchBodySchema)
  return Response.json(await updateAgentContent(key, id, patch))
})
