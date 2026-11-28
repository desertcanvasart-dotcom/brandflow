/**
 * The scopes an API key can carry. Client-safe (no Node imports) so the
 * Settings dialog and the server share one list. Migration 048 pins the same
 * vocabulary with a CHECK; adding a scope means changing both.
 */
export const API_KEY_SCOPES = ['content:read', 'content:write', 'brand:read', 'kb:read'] as const

export type ApiKeyScope = (typeof API_KEY_SCOPES)[number]

export const API_KEY_SCOPE_LABELS: Record<ApiKeyScope, { label: string; description: string }> = {
  'content:read': {
    label: 'Read content',
    description: 'List a brand’s content items, their status and where they were published.',
  },
  'content:write': {
    label: 'Propose content',
    description: 'Create content batches in In Review and edit items until they are approved. Cannot approve, schedule or publish.',
  },
  'brand:read': {
    label: 'Read brands',
    description: 'Brand profiles, strategy, tone and guidelines.',
  },
  'kb:read': {
    label: 'Read knowledge base',
    description: 'Knowledge-base passages included in a brand’s context.',
  },
}

export function isApiKeyScope(value: string): value is ApiKeyScope {
  return (API_KEY_SCOPES as readonly string[]).includes(value)
}
