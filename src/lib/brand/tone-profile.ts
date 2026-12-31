/**
 * brand_strategies.tone_profiles, read defensively. Client-safe.
 *
 * brandStrategy.upsert stores ONE object. Some readers (the content drafter,
 * the brand context banner) were written for an array and read `[0]`, which
 * on an object is undefined, so they silently showed no voice at all. Every
 * reader goes through readToneProfile, which accepts either shape.
 */
export interface ToneProfile {
  voice: string
  tone: string
  doList: string[]
  dontList: string[]
  samplePhrases: string[]
  /** Visual do's and don'ts: photography, colour, typography, framing. */
  visualRules: string
  /** Language and locale conventions, e.g. "British English", "Japanese: polite form". */
  localeRules: string
}

export function emptyToneProfile(): ToneProfile {
  return { voice: '', tone: '', doList: [], dontList: [], samplePhrases: [], visualRules: '', localeRules: '' }
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

function strList(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

export function readToneProfile(json: unknown): ToneProfile | null {
  const raw = Array.isArray(json) ? json[0] : json
  if (!raw || typeof raw !== 'object') return null
  const t = raw as Record<string, unknown>
  return {
    voice: str(t.voice),
    tone: str(t.tone),
    doList: strList(t.doList),
    dontList: strList(t.dontList),
    samplePhrases: strList(t.samplePhrases),
    visualRules: str(t.visualRules),
    localeRules: str(t.localeRules),
  }
}

export function isToneProfileEmpty(t: ToneProfile): boolean {
  return (
    !t.voice.trim() && !t.tone.trim() && !t.doList.length && !t.dontList.length &&
    !t.samplePhrases.length && !t.visualRules.trim() && !t.localeRules.trim()
  )
}
