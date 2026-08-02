import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

/**
 * Post-generation fact-invention checker for customer-facing drafts.
 *
 * The 30-run variance matrix (docs/tier1-variance-report.md) showed that
 * prompt injection cannot hold provenance: models assert specifics — group
 * caps, departure dates, seat counts, inclusions — that exist nowhere in the
 * knowledge base, in one case while disclosing they were estimates. Lexical
 * constraints self-apply at generation time; "is this number sourced?" does
 * not. So this check is deterministic and runs on the finished draft.
 *
 * A specific counts as VERIFIED only if it appears in a knowledge-base
 * document the draft was allowed to read (the brand's own documents plus
 * agency-wide ones — the same visibility rule retrieval uses). Everything
 * else is flagged for the operator. This is a review aid, not an auto-block:
 * false positives are acceptable, silent fabrications are not.
 */

export type SpecificCategory =
  | 'price'
  | 'duration'
  | 'group size'
  | 'availability'
  | 'date'
  | 'percentage'
  | 'star rating'
  | 'temperature'
  | 'statistic'

export interface ExtractedSpecific {
  /** The exact text matched in the draft. */
  match: string
  category: SpecificCategory
  /** Digit sequences used for KB matching, commas stripped. */
  numbers: string[]
}

export interface VerifiedSpecific extends ExtractedSpecific {
  verified: boolean
  /** Title of the KB document that vouches for the specific, when verified. */
  sourceDoc?: string
}

const MONTH =
  '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'

// Order matters: earlier categories claim their text first so "$1,299 per
// person" is a price, not also a statistic.
const EXTRACTORS: { category: SpecificCategory; re: RegExp }[] = [
  {
    category: 'price',
    re: /(?:[$€£]\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:USD|EGP|EUR|GBP|dollars|euros|pounds))(?:\s?(?:per\s+(?:person|traveller|traveler|night|day)|pp))?/gi,
  },
  {
    // A count attached to an inventory noun is an availability claim even
    // without "left/remaining" — "Current availability: 6 spaces" was missed
    // by a stricter pattern in testing.
    category: 'availability',
    re: /\b(?:only\s+)?\d+\s+(?:seats?|spaces?|spots?|places?|cabins?|rooms?)\b|\bsold\s+out\b/gi,
  },
  {
    category: 'date',
    re: new RegExp(
      `\\b${MONTH}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:\\s*[,&–-]\\s*\\d{1,2}(?:st|nd|rd|th)?)*\\b|\\b\\d{1,2}\\/\\d{1,2}\\/\\d{2,4}\\b|\\b${MONTH}\\s+(?:through|to|until|[-–])\\s+${MONTH}\\b`,
      'gi'
    ),
  },
  {
    // Before group size, so "free cancellation up to 48 hours" reads as a
    // duration rather than "up to 48" reading as a group cap.
    category: 'duration',
    re: /\b\d+[-\s]?(?:day|night|week|hour)s?\b/gi,
  },
  {
    category: 'group size',
    re: /\b(?:capped\s+at|limited\s+to|max(?:imum)?\s+(?:of\s+)?|groups?\s+of(?:\s+up\s+to)?|up\s+to)\s+\d+(?:\s+(?:travellers|travelers|guests|participants|people|pax))?\b|\b\d+\s+(?:travellers|travelers|guests|participants|pax)\b/gi,
  },
  { category: 'percentage', re: /\b\d+(?:\.\d+)?%/g },
  { category: 'star rating', re: /\b\d(?:\.\d)?[-\s]?star\b/gi },
  { category: 'temperature', re: /\b\d{1,2}(?:\s?[-–]\s?\d{1,2})?\s?°\s?[CF]\b/g },
  {
    // Large counts presented as facts ("2.3 million blocks", "120,000 artifacts").
    category: 'statistic',
    re: /\b\d[\d,]{3,}(?:\.\d+)?\b|\b\d+(?:\.\d+)?\s?(?:million|billion|thousand)\b/gi,
  },
]

/** Extract checkable specifics from a draft. Placeholders like [PRICE] have
 * no digits and are never flagged — they are the permitted move. */
export function extractSpecifics(text: string): ExtractedSpecific[] {
  const found: ExtractedSpecific[] = []
  const claimed: [number, number][] = []

  for (const { category, re } of EXTRACTORS) {
    re.lastIndex = 0
    for (const m of text.matchAll(re)) {
      const start = m.index ?? 0
      const end = start + m[0].length
      if (claimed.some(([s, e]) => start < e && end > s)) continue
      claimed.push([start, end])
      found.push({
        match: m[0].trim(),
        category,
        numbers: (m[0].match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, '')),
      })
    }
  }
  return found.sort((a, b) => text.indexOf(a.match) - text.indexOf(b.match))
}

/**
 * Match one extracted specific against a corpus document's text.
 *
 * Rules, deliberately conservative:
 * - The full matched phrase appearing verbatim (case/whitespace-insensitive)
 *   always verifies.
 * - A bare-number fallback applies only to numbers of 3+ digits or with a
 *   decimal point — "$1,299" is vouched for by "1299" in the KB, but a lone
 *   "12" elsewhere must NOT vouch for "capped at 12 travelers".
 */
function specificAppearsIn(spec: ExtractedSpecific, corpusText: string): boolean {
  const normalize = (s: string) => s.toLowerCase().replace(/[,\s]+/g, ' ').trim()
  const corpus = normalize(corpusText)
  const corpusDigits = corpusText.replace(/,/g, '')

  if (corpus.includes(normalize(spec.match))) return true

  return spec.numbers.some(
    (n) => (n.length >= 3 || n.includes('.')) && corpusDigits.includes(n)
  )
}

/**
 * Verify a draft's specifics against the knowledge base visible to it:
 * the brand's own documents plus agency-wide (brand_id NULL) ones when a
 * brand is given; the whole organization's documents otherwise.
 */
export async function verifyDraftSpecifics(
  supabase: SupabaseClient<Database>,
  orgId: string,
  text: string,
  brandId?: string
): Promise<{ findings: VerifiedSpecific[]; unverifiedCount: number }> {
  const specifics = extractSpecifics(text)
  if (specifics.length === 0) return { findings: [], unverifiedCount: 0 }

  let query = supabase
    .from('knowledge_base_documents')
    .select('title, extracted_text, brand_id')
    .eq('organization_id', orgId)
    .not('extracted_text', 'is', null)
  if (brandId) query = query.or(`brand_id.eq.${brandId},brand_id.is.null`)

  const { data: docs, error } = await query
  if (error) throw new Error(`draft-verifier corpus query failed: ${error.message}`)

  const findings: VerifiedSpecific[] = specifics.map((spec) => {
    const source = (docs ?? []).find((d) => specificAppearsIn(spec, d.extracted_text ?? ''))
    return source
      ? { ...spec, verified: true, sourceDoc: source.title }
      : { ...spec, verified: false }
  })

  return { findings, unverifiedCount: findings.filter((f) => !f.verified).length }
}
