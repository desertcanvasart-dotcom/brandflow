import crypto from 'crypto'
import { z } from 'zod/v4'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { triggerEmbedding } from '@/lib/ai/embedding-triggers'
import { ensureStandingProject, StandingProjectError } from '@/lib/projects/standing'
import type { AgentKey } from '@/lib/agent-auth'
import type { Database, Json } from '@/types/database'
import { AgentApiError, requireOrgBrand } from './http'

type ContentItemRow = Database['public']['Tables']['content_items']['Row']
type TaskStatus = Database['public']['Enums']['task_status']

/**
 * Content operations for the agent API. Every function takes the resolved
 * AgentKey and scopes every query to key.orgId. These run on the service
 * role, so that filter is the whole tenant boundary.
 *
 * The agent proposes; people dispose. Nothing here approves, schedules,
 * publishes, or touches social connections.
 */

export const PLATFORMS = [
  'instagram', 'facebook', 'twitter', 'linkedin',
  'tiktok', 'youtube', 'blog', 'newsletter', 'other',
] as const

export const TASK_STATUSES = [
  'backlog', 'todo', 'in_progress', 'in_review', 'client_review',
  'approved', 'scheduled', 'published', 'blocked', 'done',
] as const satisfies readonly TaskStatus[]

/** Statuses in which an agent may still edit an item. Approval belongs to humans. */
const AGENT_EDITABLE: readonly TaskStatus[] = ['in_review', 'client_review']

export const MAX_BATCH_ITEMS = 40

const hashtag = z.string().trim().min(1).max(100)

const batchItemSchema = z.object({
  platform: z.enum(PLATFORMS),
  title: z.string().trim().min(1).max(200),
  body: z.string().trim().min(1).max(10_000),
  hashtags: z.array(hashtag).max(30).default([]),
  proposedDate: z.iso.date(),
  mediaBrief: z.string().trim().min(1).max(5_000),
  shotList: z.array(z.string().trim().min(1).max(500)).max(30).optional(),
  notes: z.string().trim().max(5_000).optional(),
})

export const batchBodySchema = z.object({
  batchLabel: z.string().trim().min(1).max(120),
  items: z.array(batchItemSchema).min(1).max(MAX_BATCH_ITEMS),
})

export type BatchBody = z.infer<typeof batchBodySchema>

export const patchBodySchema = z
  .object({
    body: z.string().trim().min(1).max(10_000).optional(),
    hashtags: z.array(hashtag).max(30).optional(),
    // Only the production-brief fields are editable. source, agentKeyId and
    // batchLabel record where the item came from and are never rewritten.
    metadata: z
      .object({
        mediaBrief: z.string().trim().min(1).max(5_000).optional(),
        shotList: z.array(z.string().trim().min(1).max(500)).max(30).optional(),
        notes: z.string().trim().max(5_000).optional(),
      })
      .strict()
      .optional(),
    changeNote: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((b) => b.body !== undefined || b.hashtags !== undefined || b.metadata !== undefined, {
    message: 'Nothing to update: send body, hashtags or metadata',
  })

export type PatchBody = z.infer<typeof patchBodySchema>

// ── Reads ───────────────────────────────────────────────────

export const contentQuerySchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  // Comma-separated task statuses, e.g. "published" or "in_review,approved".
  status: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : undefined))
    .pipe(z.array(z.enum(TASK_STATUSES)).optional()),
})

export type ContentQuery = z.infer<typeof contentQuerySchema>

const LIST_LIMIT = 500
const PAGE_SIZE = 1000
/** Hard ceiling on rows scanned per request (ten pages). */
const SCAN_LIMIT = 10_000

/**
 * The brand's content items. An item's date is the first of published_at,
 * scheduled_at, the task's due date, created_at, which is what `from`/`to`
 * (inclusive, UTC days) filter on.
 */
export async function listBrandContent(key: AgentKey, brandId: string, query: ContentQuery) {
  const brand = await requireOrgBrand(key.orgId, brandId)

  const { data: projects } = await supabaseAdmin
    .from('projects')
    .select('id')
    .eq('organization_id', key.orgId)
    .eq('brand_id', brand.id)
  const projectIds = (projects ?? []).map((p) => p.id)
  if (projectIds.length === 0) return { brandId: brand.id, items: [], truncated: false }

  type ItemWithTask = ContentItemRow & {
    tasks: { id: string; title: string; status: TaskStatus; due_date: string | null; project_id: string }
  }

  // Filter through the join on the brand's (few) project ids rather than
  // passing every task id in the URL, and page past PostgREST's row cap.
  const rows: ItemWithTask[] = []
  for (let offset = 0; offset < SCAN_LIMIT; offset += PAGE_SIZE) {
    let page = supabaseAdmin
      .from('content_items')
      .select('*, tasks!inner(id, title, status, due_date, project_id)')
      .in('tasks.project_id', projectIds)
    if (query.status?.length) page = page.in('tasks.status', query.status)
    const { data, error } = await page
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + PAGE_SIZE - 1)
      .returns<ItemWithTask[]>()
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < PAGE_SIZE) break
  }

  const fromMs = query.from ? Date.parse(`${query.from}T00:00:00Z`) : -Infinity
  const toMs = query.to ? Date.parse(`${query.to}T23:59:59.999Z`) : Infinity

  const shaped = rows
    .map(({ tasks: task, ...item }) => {
      const date = item.published_at ?? item.scheduled_at ?? task.due_date ?? item.created_at
      return { item, task, date }
    })
    .filter(({ date }) => {
      const ms = Date.parse(date.length === 10 ? `${date}T00:00:00Z` : date)
      return ms >= fromMs && ms <= toMs
    })

  return {
    brandId: brand.id,
    truncated: shaped.length > LIST_LIMIT,
    items: shaped.slice(0, LIST_LIMIT).map(({ item, task, date }) => ({
      id: item.id,
      taskId: task.id,
      title: task.title,
      status: task.status,
      platform: item.platform,
      body: item.body,
      hashtags: item.hashtags ?? [],
      date,
      dueDate: task.due_date,
      scheduledAt: item.scheduled_at,
      publishedAt: item.published_at,
      publishedUrl: item.published_url,
      metadata: item.metadata,
    })),
  }
}

// ── Batch create ────────────────────────────────────────────

export interface BatchResult {
  batchLabel: string
  brandId: string
  brandName: string
  projectId: string
  items: { index: number; taskId: string; contentItemId: string }[]
}

/**
 * Creates one in_review task + content item per batch item on the brand's
 * standing project. All tasks go in one insert and all content items in a
 * second; if the second fails, the tasks are deleted (content cascades), so
 * a batch lands whole or not at all. Ids are generated here so items and
 * their tasks pair up without relying on RETURNING order.
 */
export async function createContentBatch(
  key: AgentKey,
  brandId: string,
  body: BatchBody,
): Promise<BatchResult> {
  const brand = await requireOrgBrand(key.orgId, brandId)

  let projectId: string
  try {
    const { project } = await ensureStandingProject(supabaseAdmin, {
      orgId: key.orgId,
      brandId: brand.id,
      actorId: key.createdBy,
    })
    projectId = project.id
  } catch (err) {
    if (err instanceof StandingProjectError && err.code === 'BRAND_NOT_FOUND') {
      throw new AgentApiError(404, 'Brand not found')
    }
    throw err
  }

  const rows = body.items.map((item) => ({
    item,
    taskId: crypto.randomUUID(),
    contentItemId: crypto.randomUUID(),
  }))

  const { error: taskError } = await supabaseAdmin.from('tasks').insert(
    rows.map(({ item, taskId }) => ({
      id: taskId,
      project_id: projectId,
      title: item.title,
      status: 'in_review' as const,
      due_date: item.proposedDate,
      created_by: key.createdBy,
    })),
  )
  if (taskError) {
    console.error('[agent-api] batch task insert failed:', taskError.message)
    throw new AgentApiError(500, 'Failed to create the batch; nothing was saved')
  }

  const { error: contentError } = await supabaseAdmin.from('content_items').insert(
    rows.map(({ item, taskId, contentItemId }) => ({
      id: contentItemId,
      task_id: taskId,
      platform: item.platform,
      body: item.body,
      hashtags: item.hashtags,
      metadata: {
        batchLabel: body.batchLabel,
        mediaBrief: item.mediaBrief,
        shotList: item.shotList ?? [],
        notes: item.notes ?? null,
        source: 'agent',
        agentKeyId: key.keyId,
      } satisfies Json,
    })),
  )
  if (contentError) {
    console.error('[agent-api] batch content insert failed:', contentError.message)
    const { error: cleanupError } = await supabaseAdmin
      .from('tasks')
      .delete()
      .eq('project_id', projectId)
      .in('id', rows.map((r) => r.taskId))
    if (cleanupError) {
      console.error('[agent-api] batch cleanup failed, orphaned tasks remain:', cleanupError.message)
    }
    throw new AgentApiError(500, 'Failed to create the batch; nothing was saved')
  }

  for (const { item, contentItemId } of rows) {
    triggerEmbedding(key.orgId, 'content_item', contentItemId, item.body)
  }

  return {
    batchLabel: body.batchLabel,
    brandId: brand.id,
    brandName: brand.name,
    projectId,
    items: rows.map((r, index) => ({ index, taskId: r.taskId, contentItemId: r.contentItemId })),
  }
}

// ── Edit while in review ────────────────────────────────────

/**
 * Edits an item whose task is still in_review or client_review; 409 once a
 * person has moved it on. A content_versions row snapshots the previous state
 * on every change, attributed to the key's creator with a note naming the key.
 */
export async function updateAgentContent(key: AgentKey, contentItemId: string, patch: PatchBody) {
  type ItemWithTask = ContentItemRow & {
    tasks: { id: string; status: TaskStatus; projects: { organization_id: string } }
  }

  const { data: item } = await supabaseAdmin
    .from('content_items')
    .select('*, tasks!inner(id, status, projects!inner(organization_id))')
    .eq('id', contentItemId)
    .eq('tasks.projects.organization_id', key.orgId)
    .maybeSingle<ItemWithTask>()

  // Belt and braces: the embedded filter above already scopes to the org.
  if (!item || item.tasks.projects.organization_id !== key.orgId) {
    throw new AgentApiError(404, 'Content item not found')
  }
  if (!AGENT_EDITABLE.includes(item.tasks.status)) {
    throw new AgentApiError(
      409,
      `This item is ${item.tasks.status}. Agents can only edit items still in review; approval and everything after belong to people.`,
    )
  }

  const { data: last } = await supabaseAdmin
    .from('content_versions')
    .select('version_number')
    .eq('content_item_id', item.id)
    .order('version_number', { ascending: false })
    .limit(1)
    .maybeSingle<{ version_number: number }>()

  const { error: versionError } = await supabaseAdmin.from('content_versions').insert({
    content_item_id: item.id,
    version_number: (last?.version_number ?? 0) + 1,
    body: item.body,
    media_urls: item.media_urls,
    change_note: `Agent edit (key ${key.keyId.slice(0, 8)})${patch.changeNote ? `: ${patch.changeNote}` : ''}`,
    created_by: key.createdBy,
  })
  if (versionError) {
    console.error('[agent-api] version insert failed:', versionError.message)
    throw new AgentApiError(500, 'Failed to record the previous version; nothing was changed')
  }

  const updates: Database['public']['Tables']['content_items']['Update'] = {}
  if (patch.body !== undefined) updates.body = patch.body
  if (patch.hashtags !== undefined) updates.hashtags = patch.hashtags
  if (patch.metadata) {
    const current = (item.metadata ?? {}) as Record<string, Json>
    updates.metadata = { ...current, ...patch.metadata } as Json
  }

  const { data: updated, error } = await supabaseAdmin
    .from('content_items')
    .update(updates)
    .eq('id', item.id)
    .select()
    .single<ContentItemRow>()
  if (error || !updated) {
    console.error('[agent-api] content update failed:', error?.message)
    throw new AgentApiError(500, 'Failed to update the content item')
  }

  if (patch.body !== undefined) {
    triggerEmbedding(key.orgId, 'content_item', updated.id, patch.body)
  }

  return {
    id: updated.id,
    taskId: item.tasks.id,
    status: item.tasks.status,
    body: updated.body,
    hashtags: updated.hashtags ?? [],
    metadata: updated.metadata,
    updatedAt: updated.updated_at,
  }
}
