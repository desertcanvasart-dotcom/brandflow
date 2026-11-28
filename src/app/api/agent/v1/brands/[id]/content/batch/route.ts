import { batchBodySchema, createContentBatch } from '@/lib/agent-api/content'
import { parseJsonBody, withAgentKey } from '@/lib/agent-api/http'

/**
 * POST /api/agent/v1/brands/:id/content/batch — scope content:write
 *
 * Proposes up to 40 posts at once. Each becomes a task in In Review on the
 * brand's "Ongoing content" project, with its content item. All or nothing.
 */
export const POST = withAgentKey<{ id: string }>(['content:write'], async (req, key, { id }) => {
  const body = await parseJsonBody(req, batchBodySchema)
  const result = await createContentBatch(key, id, body)
  return Response.json(result, { status: 201 })
})
