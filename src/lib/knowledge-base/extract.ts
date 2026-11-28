/**
 * Text extraction for the Knowledge Base, called in-process.
 *
 * These used to live behind /api/ai/extract-document-text and
 * /api/ai/extract-url, which the knowledge-base router reached over HTTP
 * through NEXT_PUBLIC_APP_URL. That server-to-server request carried no
 * session cookie, so in production the middleware redirected it to /login;
 * fetch followed the redirect, the router got the login page's HTML instead
 * of JSON, and every file upload, URL import and retry ended as
 * embedding_status = 'failed'. Paste Text kept working because it never
 * extracts. Calling the functions directly removes the self-request, the
 * dependency on NEXT_PUBLIC_APP_URL, and the auth hop altogether.
 *
 * Callers are tRPC procedures that have already authenticated the user and
 * resolved their org.
 */

export class ExtractionError extends Error {}

export const SUPPORTED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'text/plain',
  'text/markdown',
  'text/csv',
] as const

function countWords(text: string): number {
  return text ? text.split(/\s+/).filter(Boolean).length : 0
}

/** Download a stored file (R2 public URL) and return its plain text. */
export async function extractDocumentText(params: {
  fileUrl: string
  mimeType: string
}): Promise<{ text: string; wordCount: number }> {
  const { fileUrl, mimeType } = params

  if (!(SUPPORTED_DOCUMENT_MIME_TYPES as readonly string[]).includes(mimeType)) {
    throw new ExtractionError(`Unsupported file type: ${mimeType || 'unknown'}`)
  }

  const response = await fetch(fileUrl, { signal: AbortSignal.timeout(30000) })
  if (!response.ok) {
    throw new ExtractionError(`Failed to download file: ${response.status} ${response.statusText}`)
  }

  let text: string
  if (mimeType === 'application/pdf') {
    const buffer = await response.arrayBuffer()
    const { pdf } = await import('pdf-parse')
    const pdfData = await pdf(buffer)
    text = pdfData.text
  } else {
    text = await response.text()
  }

  text = text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

  return { text, wordCount: countWords(text) }
}

/** Fetch a public web page and return its readable text and title. */
export async function extractUrlText(url: string): Promise<{
  text: string
  wordCount: number
  pageTitle: string
  pageDescription: string
}> {
  // Fetch the page
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (compatible; AgencyBeatsBot/1.0; +https://agencybeats.com)',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
    signal: AbortSignal.timeout(15000),
  })

  if (!response.ok) {
    throw new ExtractionError(`Failed to fetch URL: ${response.status} ${response.statusText}`)
  }

  const html = await response.text()

  // Extract title from HTML
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
  const ogTitleMatch = html.match(
    /<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i
  )
  const pageTitle = ogTitleMatch?.[1] || titleMatch?.[1] || ''

  // Extract description
  const descMatch = html.match(
    /<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i
  )
  const ogDescMatch = html.match(
    /<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i
  )
  const pageDescription = ogDescMatch?.[1] || descMatch?.[1] || ''

  // Strip HTML to extract text
  let text = html
    // Remove script and style blocks
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, '')
    // Remove nav, header, footer (common non-content blocks)
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    // Remove HTML tags
    .replace(/<[^>]+>/g, ' ')
    // Decode common HTML entities
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    // Clean up whitespace
    .replace(/\s+/g, ' ')
    .trim()

  // Limit to reasonable size (~50k chars)
  if (text.length > 50000) {
    text = text.slice(0, 50000)
  }

  const wordCount = countWords(text)

  return {
    text,
    wordCount,
    pageTitle: pageTitle.trim(),
    pageDescription: pageDescription.trim(),
  }
}
