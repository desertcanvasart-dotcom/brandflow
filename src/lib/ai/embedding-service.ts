import { supabaseAdmin } from '@/lib/supabase/admin'
import { generateEmbedding, generateEmbeddings, chunkText } from './embeddings'
import type { EmbeddingSourceType } from '@/types/enums'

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
    metadata,
  }))

  // Bulk insert — supabase accepts arrays
  const { error } = await supabaseAdmin.from('embeddings').insert(rows as any)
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
}

export async function searchSimilar({
  orgId,
  query,
  sourceType,
  limit = 10,
  threshold = 0.7,
  brandId,
}: SearchParams) {
  const queryEmbedding = await generateEmbedding(query)

  const { data, error } = await supabaseAdmin.rpc('match_embeddings' as any, {
    query_embedding: JSON.stringify(queryEmbedding),
    match_org_id: orgId,
    match_threshold: threshold,
    match_count: limit,
    filter_source_type: sourceType ?? null,
    filter_brand_id: brandId ?? null,
  } as any)

  if (error) {
    console.error('[embeddings] Search error:', error.message)
    return []
  }

  // The rpc name is cast, so its return is untyped. Assert the shape
  // match_embeddings actually returns (migration 032) once here, rather
  // than at each call site.
  return (data ?? []) as SimilarMatch[]
}

export async function deleteEmbeddings(sourceType: EmbeddingSourceType, sourceId: string) {
  await supabaseAdmin
    .from('embeddings')
    .delete()
    .eq('source_type', sourceType)
    .eq('source_id', sourceId)
}
