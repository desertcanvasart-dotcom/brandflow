/**
 * Reads the fields the agent API stores in content_items.metadata
 * (src/lib/agent-api/content.ts). Client-safe. Defensive about shape:
 * metadata is JSONB that people and older code can also write.
 */
export interface ContentBrief {
  /** True when the item was proposed through the agent API. */
  isAgent: boolean
  batchLabel: string | null
  mediaBrief: string | null
  shotList: string[]
  notes: string | null
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v : null
}

export function readContentBrief(metadata: unknown): ContentBrief {
  const m = metadata && typeof metadata === 'object' && !Array.isArray(metadata)
    ? (metadata as Record<string, unknown>)
    : {}
  return {
    isAgent: m.source === 'agent',
    batchLabel: str(m.batchLabel),
    mediaBrief: str(m.mediaBrief),
    shotList: Array.isArray(m.shotList) ? m.shotList.filter((s): s is string => typeof s === 'string' && !!s.trim()) : [],
    notes: str(m.notes),
  }
}

export function hasProductionBrief(brief: ContentBrief): boolean {
  return !!brief.mediaBrief || brief.shotList.length > 0 || !!brief.notes
}
