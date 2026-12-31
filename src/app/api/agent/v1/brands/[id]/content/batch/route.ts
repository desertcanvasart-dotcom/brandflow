import { batchBodySchema, createContentBatch } from '@/lib/agent-api/content'
import { parseJsonBody, withAgentKey } from '@/lib/agent-api/http'
import { notifyContentBatch } from '@/lib/agent-api/notify'

/**
 * POST /api/agent/v1/brands/:id/content/batch — scope content:write
 *
 * Proposes up to 40 posts at once. Each becomes a task in In Review on the
 * brand's "Ongoing content" project, with its content item. All or nothing.
 * Managers and admins are then notified (content_batch_created).
 */
export const POST = withAgentKey<{ id: string }>(['content:write'], async (req, key, { id }) => {
  const body = await parseJsonBody(req, batchBodySchema)
  const result = await createContentBatch(key, id, body)
  await notifyContentBatch(key, result)
  return Response.json(result, { status: 201 })
})
