/** Hashtags as typed ("aswan, #nile") to the stored form ("#aswan", "#nile"). */
export function parseHashtags(input: string): string[] {
  const seen = new Set<string>()
  const tags: string[] = []
  for (const raw of input.split(/[\s,]+/)) {
    // Letters, marks and digits of any script: Arabic tags are ordinary here.
    const word = raw.replace(/[^\p{L}\p{M}\p{N}_]/gu, '')
    if (!word || seen.has(word.toLowerCase())) continue
    seen.add(word.toLowerCase())
    tags.push(`#${word}`)
  }
  return tags
}

/** The copy followed by its hashtags, leaving out any the copy already uses. */
export function withHashtags(text: string, hashtags: string[] | undefined): string {
  const used = new Set((text.match(/#[\p{L}\p{M}\p{N}_]+/gu) ?? []).map((t) => t.toLowerCase()))
  const extra = (hashtags ?? [])
    .map((t) => (t.startsWith('#') ? t : `#${t}`))
    .filter((t) => t.length > 1 && !used.has(t.toLowerCase()))
  return [text, extra.join(' ')].filter(Boolean).join('\n\n')
}
