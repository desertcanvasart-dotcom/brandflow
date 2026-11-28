import { contentQuerySchema, listBrandContent } from '@/lib/agent-api/content'
import { parseQuery, withAgentKey } from '@/lib/agent-api/http'

/**
 * GET /api/agent/v1/brands/:id/content?from=&to=&status= — scope content:read
 *
 * The brand's content items, newest first, up to 500. Used to avoid
 * repeating topics and to read performance later.
 */
export const GET = withAgentKey<{ id: string }>(['content:read'], async (req, key, { id }) => {
  const query = parseQuery(req, contentQuerySchema)
  return Response.json(await listBrandContent(key, id, query))
})
