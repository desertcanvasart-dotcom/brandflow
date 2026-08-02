import { createAnthropic } from '@ai-sdk/anthropic'

// Use APP_ANTHROPIC_KEY (which won't be shadowed by Claude Desktop's
// empty ANTHROPIC_API_KEY system env var), falling back to the standard name.
const appKey = process.env.APP_ANTHROPIC_KEY
const stdKey = process.env.ANTHROPIC_API_KEY
const apiKey = appKey || stdKey || ''

// Startup identification of which credential this process is actually
// using. When two variables both hold keys, the preference order silently
// decides which one bills — a mismatch here once cost days of debugging a
// funded key that sat unused in the fallback variable. Last 4 chars only.
{
  const source = appKey ? 'APP_ANTHROPIC_KEY' : stdKey ? 'ANTHROPIC_API_KEY' : null
  const shadowed =
    appKey && stdKey && appKey !== stdKey
      ? ` — ANTHROPIC_API_KEY (…${stdKey.slice(-4)}) is also set and being IGNORED`
      : ''
  console.log(
    source
      ? `[ai/provider] Anthropic key source: ${source} (…${apiKey.slice(-4)})${shadowed}`
      : '[ai/provider] NO Anthropic key found (checked APP_ANTHROPIC_KEY, ANTHROPIC_API_KEY) — generation will fail'
  )
}

export const anthropic = createAnthropic({
  apiKey,
  baseURL: 'https://api.anthropic.com/v1',
})

export const defaultModel = anthropic('claude-sonnet-4-5-20250929')
