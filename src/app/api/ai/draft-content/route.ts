import { streamText } from 'ai'
import { createClient } from '@/lib/supabase/server'
import { withTier1 } from '@/lib/ai/tier1-context'
import { defaultModel } from '@/lib/ai/provider'
import { CONTENT_DRAFTER_PROMPT } from '@/lib/ai/prompts'

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return new Response('Unauthorized', { status: 401 })
    const orgId = user.app_metadata?.organization_id as string | undefined

    const { brief, platform, brandGuidelines, brandVoice, additionalContext } = await req.json()

    const result = streamText({
      model: defaultModel,
      system: orgId ? await withTier1(CONTENT_DRAFTER_PROMPT, orgId) : CONTENT_DRAFTER_PROMPT,
      prompt: `Platform: ${platform || 'general'}
Brand Voice: ${brandVoice || 'professional'}
Brand Guidelines: ${brandGuidelines || 'N/A'}
${additionalContext ? `Additional Context: ${additionalContext}` : ''}

Brief:
${brief}`,
    })

    return result.toTextStreamResponse()
  } catch (error) {
    console.error('[ai/draft-content] Error:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal server error' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
}
