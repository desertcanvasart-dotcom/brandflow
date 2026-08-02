import { createClient } from '@/lib/supabase/server'
import { verifyDraftSpecifics } from '@/lib/ai/draft-verifier'

/**
 * Post-generation fact-invention check for customer-facing drafts.
 * Deterministic — no LLM involved. See src/lib/ai/draft-verifier.ts.
 */
export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return new Response('Unauthorized', { status: 401 })

    const orgId = user.app_metadata?.organization_id as string | undefined
    if (!orgId) return new Response('No organization', { status: 403 })

    const { text, brandId } = (await req.json()) as { text?: string; brandId?: string }
    if (!text?.trim()) {
      return Response.json({ findings: [], unverifiedCount: 0 })
    }
    if (text.length > 50_000) {
      return Response.json({ error: 'Text too long to verify' }, { status: 400 })
    }

    const result = await verifyDraftSpecifics(supabase, orgId, text, brandId)
    return Response.json(result)
  } catch (error) {
    console.error('[ai/verify-draft] Error:', error)
    return Response.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    )
  }
}
