import { supabaseAdmin } from '@/lib/supabase/admin'
import { generateEmbedding, generateEmbeddings, chunkText } from './embeddings'
import type { EmbeddingSourceType } from '@/types/enums'
import type { Json } from '@/types/database'

interface UpsertEmbeddingsParams {
  orgId: string
  sourceType: EmbeddingSourceType
  sourceId: string
  text: string
  metadata?: Record<string, unknown>
}

export async function upsertEmbeddings({
  orgId,
  sourceType,
  sourceId,
  text,
  metadata = {},
}: UpsertEmbeddingsParams) {
  // Delete existing embeddings for this source
  await supabaseAdmin
    .from('embeddings')
    .delete()
    .eq('source_type', sourceType)
    .eq('source_id', sourceId)

  if (!text.trim()) return

  const chunks = chunkText(text)
  const vectors = await generateEmbeddings(chunks)

  const rows = chunks.map((chunk, i) => ({
    organization_id: orgId,
    source_type: sourceType,
    source_id: sourceId,
    chunk_index: i,
    chunk_text: chunk,
    embedding: JSON.stringify(vectors[i]),
    metadata: metadata as Json,
  }))

  // Bulk insert — supabase accepts arrays
  const { error } = await supabaseAdmin.from('embeddings').insert(rows)
  if (error) console.error('[embeddings] Insert error:', error.message)

  // Update chunk_count on source document if applicable
  if (sourceType === 'document') {
    await supabaseAdmin
      .from('knowledge_base_documents')
      .update({ chunk_count: chunks.length })
      .eq('id', sourceId)
      .then(({ error: updateErr }) => {
        if (updateErr) console.error('[embeddings] chunk_count update error:', updateErr.message)
      })
  }
}

/**
 * Default similarity floor for question-to-passage retrieval over
 * knowledge-base documents. Empirically (2026-08-02, 8-query × 4-threshold
 * matrix in docs/: correct passages score 0.36–0.63 on
 * text-embedding-3-small; no-answer queries top out at ~0.35): 0.6 discarded
 * top-ranked correct content on 3 of 6 real queries, 0.25 admitted
 * confident-looking irrelevance on queries with no answer in the KB. 0.35
 * sits in the observed gap. The k-cap (limit) does the real bounding.
 * Override without a code change via KB_MATCH_THRESHOLD.
 */
export const MATCH_THRESHOLD = Number(process.env.KB_MATCH_THRESHOLD ?? '0.35')

/** One row from match_embeddings — see migration 032. */
export interface SimilarMatch {
  id: string
  source_type: EmbeddingSourceType
  source_id: string
  chunk_text: string
  metadata: Record<string, unknown>
  similarity: number
}

interface SearchParams {
  orgId: string
  query: string
  sourceType?: EmbeddingSourceType
  limit?: number
  threshold?: number
  /**
   * Restrict results to one brand. Agency-scope rows (brand_id IS NULL)
   * are always included, so the agency's own process knowledge informs
   * every client's output while one client's material never reaches
   * another. Omit to search the whole organization.
   */
  brandId?: string
  /**
   * Restrict results to agency-scope rows only (brand_id IS NULL),
   * regardless of brandId. Client-facing callers that have no brand in
   * hand must pass this: their omitted brandId would otherwise mean
   * "every brand's material", and the safe failure direction for output
   * a client will see is agency knowledge, not the whole organization.
   * Operator surfaces (Hub Ask, global search) omit it deliberately.
   */
  agencyOnly?: boolean
}

export async function searchSimilar({
  orgId,
  query,
  sourceType,
  limit = 10,
  threshold = MATCH_THRESHOLD,
  brandId,
  agencyOnly,
}: SearchParams) {
  const queryEmbedding = await generateEmbedding(query)

  const { data, error } = await supabaseAdmin.rpc('match_embeddings', {
    query_embedding: JSON.stringify(queryEmbedding),
    match_org_id: orgId,
    match_threshold: threshold,
    match_count: limit,
    filter_source_type: sourceType,
    filter_brand_id: brandId,
    filter_agency_only: agencyOnly ?? false,
  })

  if (error) {
    console.error('[embeddings] Search error:', error.message)
    return []
  }

  return (data ?? []) as SimilarMatch[]
}

export async function deleteEmbeddings(sourceType: EmbeddingSourceType, sourceId: string) {
  await supabaseAdmin
    .from('embeddings')
    .delete()
    .eq('source_type', sourceType)
    .eq('source_id', sourceId)
}
