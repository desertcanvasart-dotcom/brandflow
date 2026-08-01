import { supabaseAdmin } from '@/lib/supabase/admin'

/**
 * Tier 1 — always-on generation context.
 *
 * Agency standards are not facts to be retrieved when a query happens to
 * resemble them; they apply to every generation task unconditionally. Cosine
 * similarity is the wrong mechanism for "this always applies", so these
 * sections bypass retrieval entirely and are appended to the system prompt of
 * every generation call.
 *
 * The CONTENT lives only in knowledge_base_documents — this module stores
 * pointers (document title + section headings) and extracts the sections
 * verbatim at call time, so a UI edit to a source document propagates within
 * CACHE_TTL_MS and there is never a second copy to drift. If a document is
 * renamed or a heading changes, extraction fails loudly (console.warn) and the
 * section is omitted rather than silently replaced with stale text.
 *
 * Kill switch: set TIER1_CONTEXT=off to disable injection everywhere (restores
 * pre-Tier-1 behaviour exactly, including the Ask route's no-results
 * short-circuit).
 */

interface Tier1Source {
  docTitle: string
  headings: string[]
}

// Pointers only — content is read from the knowledge base at call time.
const TIER1_SOURCES: Tier1Source[] = [
  { docTitle: 'House Style Guide', headings: ['The three tests', 'Banned vocabulary'] },
  { docTitle: 'Agency Operating Model', headings: ['Source-of-truth hierarchy'] },
  { docTitle: 'AI Agent Policy', headings: ['Required behaviour', 'Prohibited'] },
]

const CACHE_TTL_MS = 60_000

const cache = new Map<string, { block: string | null; at: number }>()

export function isTier1Enabled(): boolean {
  return process.env.TIER1_CONTEXT !== 'off'
}

/**
 * Extract one markdown section verbatim: from the heading line (matched by
 * text, ignoring any "N." numbering prefix) to the next heading of the same
 * or higher level. Returns null when the heading is absent.
 */
export function extractSection(markdown: string, heading: string): string | null {
  const lines = markdown.split('\n')
  const escaped = heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const headingRe = new RegExp(`^(#{1,6})\\s*(?:\\d+\\.\\s*)?${escaped}\\s*$`, 'i')

  let start = -1
  let level = 0
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(headingRe)
    if (m) {
      start = i
      level = m[1].length
      break
    }
  }
  if (start === -1) return null

  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#{1,6})\s/)
    if (m && m[1].length <= level) {
      end = i
      break
    }
  }
  return lines.slice(start, end).join('\n').trim()
}

/**
 * Assemble the Tier 1 block for an organization. Cached per org for
 * CACHE_TTL_MS. Returns null when disabled, or when nothing could be
 * extracted (never throws — generation must not fail because standards
 * couldn't be loaded, but every miss is logged).
 */
export async function getTier1Block(orgId: string): Promise<string | null> {
  if (!isTier1Enabled()) return null

  const cached = cache.get(orgId)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.block

  let block: string | null = null
  try {
    const { data: docs, error } = await supabaseAdmin
      .from('knowledge_base_documents')
      .select('title, extracted_text')
      .eq('organization_id', orgId)
      .is('brand_id', null)
      .in('title', TIER1_SOURCES.map((s) => s.docTitle))

    if (error) throw new Error(error.message)

    const byTitle = new Map((docs ?? []).map((d) => [d.title, d.extracted_text ?? '']))
    const sections: string[] = []

    for (const source of TIER1_SOURCES) {
      const text = byTitle.get(source.docTitle)
      if (!text) {
        console.warn(`[tier1] document not found in knowledge base: "${source.docTitle}"`)
        continue
      }
      for (const heading of source.headings) {
        const section = extractSection(text, heading)
        if (!section) {
          console.warn(`[tier1] section "${heading}" not found in "${source.docTitle}"`)
          continue
        }
        sections.push(`[From "${source.docTitle}"]\n${section}`)
      }
    }

    if (sections.length > 0) {
      // The sections below are agency prose written for humans in a workflow.
      // Injected as system prompt they read as instructions about the
      // assistant's own role, and the model starts performing the workflow
      // (compliance commentary, refusals) instead of producing text that
      // satisfies it. The preamble reframes them as constraints on the
      // output, and gives a permitted move for missing information so
      // "don't invent" has an alternative other than refusing or guessing.
      block = [
        '--- AGENCY STANDARDS (ALWAYS APPLY) ---',
        'The standards below are quality constraints on the text you produce.',
        'They are not instructions to narrate, audit, or enforce a workflow.',
        'Apply them silently: no compliance commentary, no self-checklists, no',
        'references to policy sections. Produce the requested draft. Where they',
        'conflict with retrieved context or the request itself, the standards',
        'win. Where required information is genuinely missing — price, dates,',
        'availability, inclusions — use a clearly marked placeholder such as',
        '[PRICE] or [DEPARTURE DATE] rather than inventing a value, and note',
        'what is needed in one closing line.',
        '',
        sections.join('\n\n'),
        '--- END AGENCY STANDARDS ---',
      ].join('\n')
    }
  } catch (err) {
    console.warn(
      `[tier1] failed to build block, generating without it: ${err instanceof Error ? err.message : String(err)}`
    )
  }

  cache.set(orgId, { block, at: Date.now() })
  return block
}

/**
 * Append the Tier 1 block to a generation system prompt. No-op when disabled
 * or unavailable.
 */
export async function withTier1(baseSystem: string, orgId: string): Promise<string> {
  const block = await getTier1Block(orgId)
  return block ? `${baseSystem}\n\n${block}` : baseSystem
}
