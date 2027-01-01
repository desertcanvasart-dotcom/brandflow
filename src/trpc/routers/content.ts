import { z } from 'zod/v4'
import { TRPCError } from '@trpc/server'
import { createTRPCRouter, orgProcedure, managerProcedure } from '../init'
import { logActivity } from '@/lib/activity/log'
import { createNotification } from '@/lib/notifications/create'
import { triggerEmbedding, triggerEmbeddingDeletion } from '@/lib/ai/embedding-triggers'
import { recordTaskStatusChange } from '@/lib/tasks/status-change'
import { POST_IMAGES_MAX } from '@/lib/content/media'
import { requirePlatform, requirePublishable, taskWriteError } from '@/lib/content/approval'
import { notifyReviewers } from '@/lib/content/review-notify'
import { supabaseAdmin } from '@/lib/supabase/admin'
import type { Database } from '@/types/database'

type ContentItemRow = Database['public']['Tables']['content_items']['Row']
type ContentVersionRow = Database['public']['Tables']['content_versions']['Row']

const platformEnum = z.enum([
  'instagram', 'facebook', 'twitter', 'linkedin',
  'tiktok', 'youtube', 'blog', 'newsletter', 'other',
])

type EditedTask = Pick<
  Database['public']['Tables']['tasks']['Row'],
  'id' | 'title' | 'status' | 'project_id' | 'assignee_id' | 'reviewer_id'
>

async function loadEditedTask(taskId: string): Promise<EditedTask | null> {
  const { data } = await supabaseAdmin
    .from('tasks')
    .select('id, title, status, project_id, assignee_id, reviewer_id')
    .eq('id', taskId)
    .maybeSingle<EditedTask>()
  return data
}

/**
 * The database (051) sends an approved post back to review when a creator
 * changes it. Detect that, tell the people who must approve it again, and
 * report it so the editor can say so.
 */
async function reportReopenedReview(before: EditedTask | null, orgId: string, actorId: string): Promise<boolean> {
  if (!before || (before.status !== 'approved' && before.status !== 'scheduled')) return false
  const after = await loadEditedTask(before.id)
  if (after?.status !== 'in_review') return false
  await notifyReviewers({
    orgId,
    actorId,
    task: after,
    title: `"${after.title}" was edited and needs approval again`,
    body: before.status === 'scheduled' ? 'It was scheduled. Approve it and set the date again.' : 'It was already approved.',
  })
  return true
}

/** Statuses an item can be approved from: the Queue's In Review column. */
const APPROVABLE_STATUSES = ['in_review', 'client_review'] as const

export const contentRouter = createTRPCRouter({
  // ── Approve from the Queue ────────────────────────────────
  // One click per card, or many from the List view's bulk bar. Moves each
  // item's task from In Review to Approved. Manager-only: approval is the
  // human decision the agent API is never allowed to make.
  //
  // The update is conditional on the task still being in review, so an item
  // someone else has meanwhile approved, scheduled or sent back is skipped
  // rather than dragged backwards. Items outside the caller's org are
  // filtered out before anything is written.
  approve: managerProcedure
    .input(z.object({ contentItemIds: z.array(z.string().uuid()).min(1).max(200) }))
    .mutation(async ({ ctx, input }) => {
      type ItemTask = {
        id: string
        task_id: string
        platform: Database['public']['Enums']['content_platform']
        tasks: {
          id: string
          title: string
          status: Database['public']['Enums']['task_status']
          project_id: string
          assignee_id: string | null
          reviewer_id: string | null
          projects: { organization_id: string; name: string }
        }
      }

      const { data: items, error } = await ctx.supabase
        .from('content_items')
        .select('id, task_id, platform, tasks!inner(id, title, status, project_id, assignee_id, reviewer_id, projects!inner(organization_id, name))')
        .in('id', input.contentItemIds)
        .eq('tasks.projects.organization_id', ctx.orgId)
        .returns<ItemTask[]>()
      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })

      // A post with no platform has nowhere to go. Refused here, before anyone
      // schedules it, and counted so the Queue can say why.
      const inReview = (items ?? []).filter((i) => (APPROVABLE_STATUSES as readonly string[]).includes(i.tasks.status))
      const noPlatform = new Set(inReview.filter((i) => i.platform === 'other').map((i) => i.task_id))
      const needsPlatform = inReview.filter((i) => noPlatform.has(i.task_id)).length

      const tasksById = new Map<string, ItemTask['tasks']>()
      for (const item of items ?? []) {
        if (item.tasks.projects.organization_id !== ctx.orgId) continue
        if (!(APPROVABLE_STATUSES as readonly string[]).includes(item.tasks.status)) continue
        if (noPlatform.has(item.task_id)) continue
        tasksById.set(item.tasks.id, item.tasks)
      }

      if (tasksById.size === 0) {
        return { approved: 0, skipped: input.contentItemIds.length - needsPlatform, needsPlatform }
      }

      const { data: updated, error: updateError } = await ctx.supabase
        .from('tasks')
        .update({ status: 'approved' })
        .in('id', [...tasksById.keys()])
        .in('status', [...APPROVABLE_STATUSES])
        .select('id')
      if (updateError) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: updateError.message })

      const approvedTaskIds = new Set((updated ?? []).map((t) => t.id))
      for (const taskId of approvedTaskIds) {
        const task = tasksById.get(taskId)!
        recordTaskStatusChange({
          supabase: ctx.supabase,
          orgId: ctx.orgId,
          actorId: ctx.user.id,
          task,
          projectName: task.projects.name,
          newStatus: 'approved',
        })
      }

      const approvedItems = (items ?? []).filter((i) => approvedTaskIds.has(i.task_id)).length
      return { approved: approvedItems, skipped: input.contentItemIds.length - approvedItems - needsPlatform, needsPlatform }
    }),

  create: orgProcedure
    .input(z.object({
      taskId: z.string().uuid(),
      platform: platformEnum.optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from('content_items')
        .insert({
          task_id: input.taskId,
          platform: input.platform ?? 'other',
        })
        .select()
        .single<ContentItemRow>()

      if (error) throw taskWriteError(error)
      return data
    }),

  listByTaskId: orgProcedure
    .input(z.object({ taskId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data } = await ctx.supabase
        .from('content_items')
        .select('*')
        .eq('task_id', input.taskId)
        .order('created_at', { ascending: true })
        .returns<ContentItemRow[]>()

      return data ?? []
    }),

  update: orgProcedure
    .input(z.object({
      id: z.string().uuid(),
      body: z.string().optional(),
      // Platforms fetch these themselves, so they must be public web addresses.
      mediaUrls: z.array(z.url({ protocol: /^https?$/ })).max(POST_IMAGES_MAX).optional(),
      hashtags: z.array(z.string().trim().min(1).max(100)).max(30).optional(),
      scheduledAt: z.string().optional().nullable(),
      platform: platformEnum.optional(),
      changeNote: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Get current content item by its own ID
      const { data: existing } = await ctx.supabase
        .from('content_items')
        .select('*')
        .eq('id', input.id)
        .single<ContentItemRow>()

      if (!existing) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Content item not found' })
      }

      const taskBefore = await loadEditedTask(existing.task_id)

      // Auto-create version before update (only if body exists)
      if (existing.body) {
        const { data: versions } = await ctx.supabase
          .from('content_versions')
          .select('version_number')
          .eq('content_item_id', existing.id)
          .order('version_number', { ascending: false })
          .limit(1)
          .returns<{ version_number: number }[]>()

        const nextVersion = (versions?.[0]?.version_number ?? 0) + 1

        await ctx.supabase.from('content_versions').insert({
          content_item_id: existing.id,
          version_number: nextVersion,
          body: existing.body,
          media_urls: existing.media_urls,
          change_note: input.changeNote ?? null,
          created_by: ctx.user.id,
        })
      }

      // Update the content item
      const updates: Record<string, unknown> = {}
      if (input.body !== undefined) updates.body = input.body
      if (input.mediaUrls) updates.media_urls = input.mediaUrls
      if (input.hashtags) updates.hashtags = input.hashtags
      if (input.scheduledAt !== undefined) updates.scheduled_at = input.scheduledAt
      if (input.platform) updates.platform = input.platform

      const { data, error } = await ctx.supabase
        .from('content_items')
        .update(updates)
        .eq('id', existing.id)
        .select()
        .single<ContentItemRow>()

      if (error) throw taskWriteError(error)

      // Embed content body for RAG
      if (input.body && data) {
        triggerEmbedding(ctx.orgId, 'content_item', data.id, input.body)
      }

      const sentBackToReview = await reportReopenedReview(taskBefore, ctx.orgId, ctx.user.id)
      return { ...data, sentBackToReview }
    }),

  delete: orgProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      // Clean up embeddings before deleting
      triggerEmbeddingDeletion('content_item', input.id)

      const { error } = await ctx.supabase
        .from('content_items')
        .delete()
        .eq('id', input.id)

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      return { success: true }
    }),

  getVersions: orgProcedure
    .input(z.object({ contentItemId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data } = await ctx.supabase
        .from('content_versions')
        .select('*')
        .eq('content_item_id', input.contentItemId)
        .order('version_number', { ascending: false })
        .returns<ContentVersionRow[]>()

      return data ?? []
    }),

  // ── Pipeline & scheduling procedures ──

  listPipeline: orgProcedure
    .input(z.object({
      brandId: z.string().uuid().optional(),
      platform: platformEnum.optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      type PipelineItem = ContentItemRow & {
        tasks: {
          id: string
          title: string
          status: string
          assignee_id: string | null
          due_date: string | null
          projects: {
            organization_id: string
            brand_id: string
            name: string
            brands: { name: string; logo_url: string | null }
          }
        }
      }

      const pipelineStatuses = ['in_review', 'client_review', 'approved', 'scheduled', 'published']

      const { data } = await ctx.supabase
        .from('content_items')
        .select('*, tasks!inner(id, title, status, assignee_id, due_date, projects!inner(organization_id, brand_id, name, brands(name, logo_url)))')
        .order('created_at', { ascending: true })
        .returns<PipelineItem[]>()

      let filtered = (data ?? []).filter(
        (item) =>
          item.tasks.projects.organization_id === ctx.orgId &&
          pipelineStatuses.includes(item.tasks.status)
      )

      if (input?.brandId) {
        filtered = filtered.filter((item) => item.tasks.projects.brand_id === input.brandId)
      }
      if (input?.platform) {
        filtered = filtered.filter((item) => item.platform === input.platform)
      }

      return filtered
    }),

  listQueue: orgProcedure
    .input(z.object({
      brandId: z.string().uuid().optional(),
      platform: platformEnum.optional(),
      status: z.string().optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      type QueueItem = ContentItemRow & {
        tasks: {
          id: string
          title: string
          status: string
          projects: {
            organization_id: string
            brand_id: string
            name: string
            brands: { name: string }
          }
        }
      }

      const { data } = await ctx.supabase
        .from('content_items')
        .select('*, tasks!inner(id, title, status, projects!inner(organization_id, brand_id, name, brands(name)))')
        .not('scheduled_at', 'is', null)
        .order('scheduled_at', { ascending: true })

      // Filter by org
      let filtered = ((data ?? []) as QueueItem[]).filter(
        (item) => item.tasks.projects.organization_id === ctx.orgId
      )

      // Apply optional filters
      if (input?.brandId) {
        filtered = filtered.filter((item) => item.tasks.projects.brand_id === input.brandId)
      }
      if (input?.platform) {
        filtered = filtered.filter((item) => item.platform === input.platform)
      }
      if (input?.status) {
        filtered = filtered.filter((item) => item.tasks.status === input.status)
      }

      return filtered
    }),

  schedule: orgProcedure
    .input(z.object({
      contentItemId: z.string().uuid(),
      scheduledAt: z.string(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Scheduling is what lets a post go out, so it needs approval first.
      const { item } = await requirePublishable(ctx.supabase, ctx.orgId, input.contentItemId)
      requirePlatform(item)

      // Update scheduled_at on content item
      const { data, error } = await ctx.supabase
        .from('content_items')
        .update({ scheduled_at: input.scheduledAt })
        .eq('id', input.contentItemId)
        .select()
        .single<ContentItemRow>()

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })

      // Approved -> scheduled. Service role: RLS lets a creator schedule the
      // item but not update a task assigned to someone else, which left a dated
      // post that never went out. Conditional, so it can never approve.
      await supabaseAdmin
        .from('tasks')
        .update({ status: 'scheduled' as const })
        .eq('id', data.task_id)
        .eq('status', 'approved')

      // ── Automation hooks ──
      try {
        const { data: task } = await ctx.supabase
          .from('tasks')
          .select('id, title, project_id, assignee_id, projects(name)')
          .eq('id', data.task_id)
          .single<{
            id: string; title: string; project_id: string
            assignee_id: string | null
            projects: { name: string } | null
          }>()

        const { data: actor } = await ctx.supabase
          .from('organization_members')
          .select('display_name')
          .eq('user_id', ctx.user.id)
          .eq('organization_id', ctx.orgId)
          .single<{ display_name: string | null }>()

        const actorName = actor?.display_name ?? 'Someone'

        await logActivity({
          supabase: ctx.supabase,
          orgId: ctx.orgId,
          actorId: ctx.user.id,
          action: 'content_scheduled',
          entityType: 'content_item',
          entityId: data.id,
          projectId: task?.project_id ?? null,
          metadata: {
            task_title: task?.title,
            project_name: task?.projects?.name,
            platform: data.platform,
            scheduled_at: input.scheduledAt,
            actor_name: actorName,
          },
        })

        if (task?.assignee_id && task.assignee_id !== ctx.user.id) {
          const taskUrl = `/projects/${task.project_id}?task=${task.id}`
          await createNotification({
            supabase: ctx.supabase,
            orgId: ctx.orgId,
            actorId: ctx.user.id,
            recipientUserId: task.assignee_id,
            type: 'content_scheduled',
            title: `Content scheduled for "${task.title}"`,
            body: `${actorName} scheduled ${data.platform} content for ${new Date(input.scheduledAt).toLocaleDateString()}`,
            link: taskUrl,
            metadata: { task_id: task.id, content_item_id: data.id },
          })
        }
      } catch {
        // Never break the main operation
      }

      return data
    }),

  unschedule: orgProcedure
    .input(z.object({
      contentItemId: z.string().uuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Get content item to find task_id
      const { data: item } = await ctx.supabase
        .from('content_items')
        .select('*')
        .eq('id', input.contentItemId)
        .single<ContentItemRow>()

      if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'Content item not found' })

      // Clear scheduled_at
      const { data, error } = await ctx.supabase
        .from('content_items')
        .update({ scheduled_at: null })
        .eq('id', input.contentItemId)
        .select()
        .single<ContentItemRow>()

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })

      // Check if any other content items on this task still have a schedule
      const { data: siblings } = await ctx.supabase
        .from('content_items')
        .select('id')
        .eq('task_id', item.task_id)
        .not('scheduled_at', 'is', null)
        .neq('id', input.contentItemId)

      // Only revert task status if no siblings are scheduled
      // Only from scheduled: unscheduling a draft must not approve it.
      if (!siblings || siblings.length === 0) {
        await supabaseAdmin
          .from('tasks')
          .update({ status: 'approved' as const })
          .eq('id', data.task_id)
          .eq('status', 'scheduled')
      }

      return data
    }),

  markPublished: orgProcedure
    .input(z.object({
      contentItemId: z.string().uuid(),
      publishedUrl: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      await requirePublishable(ctx.supabase, ctx.orgId, input.contentItemId)

      const updates: Record<string, unknown> = {
        published_at: new Date().toISOString(),
      }
      if (input.publishedUrl) updates.published_url = input.publishedUrl

      const { data, error } = await ctx.supabase
        .from('content_items')
        .update(updates)
        .eq('id', input.contentItemId)
        .select()
        .single<ContentItemRow>()

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })

      // Auto-transition task to 'published'
      await ctx.supabase
        .from('tasks')
        .update({ status: 'published' as const })
        .eq('id', data.task_id)

      // ── Automation hooks ──
      try {
        const { data: task } = await ctx.supabase
          .from('tasks')
          .select('id, title, project_id, assignee_id, projects(name)')
          .eq('id', data.task_id)
          .single<{
            id: string; title: string; project_id: string
            assignee_id: string | null
            projects: { name: string } | null
          }>()

        const { data: actor } = await ctx.supabase
          .from('organization_members')
          .select('display_name')
          .eq('user_id', ctx.user.id)
          .eq('organization_id', ctx.orgId)
          .single<{ display_name: string | null }>()

        const actorName = actor?.display_name ?? 'Someone'

        await logActivity({
          supabase: ctx.supabase,
          orgId: ctx.orgId,
          actorId: ctx.user.id,
          action: 'content_published',
          entityType: 'content_item',
          entityId: data.id,
          projectId: task?.project_id ?? null,
          metadata: {
            task_title: task?.title,
            project_name: task?.projects?.name,
            platform: data.platform,
            published_url: input.publishedUrl,
            actor_name: actorName,
          },
        })

        if (task?.assignee_id && task.assignee_id !== ctx.user.id) {
          const taskUrl = `/projects/${task.project_id}?task=${task.id}`
          await createNotification({
            supabase: ctx.supabase,
            orgId: ctx.orgId,
            actorId: ctx.user.id,
            recipientUserId: task.assignee_id,
            type: 'content_published',
            title: `"${task.title}" has been published`,
            body: `${actorName} marked ${data.platform} content as published`,
            link: taskUrl,
            metadata: { task_id: task.id, content_item_id: data.id },
          })
        }
      } catch {
        // Never break the main operation
      }

      return data
    }),

  restoreVersion: orgProcedure
    .input(z.object({
      contentItemId: z.string().uuid(),
      versionId: z.string().uuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { data: version } = await ctx.supabase
        .from('content_versions')
        .select('*')
        .eq('id', input.versionId)
        .eq('content_item_id', input.contentItemId)
        .single<ContentVersionRow>()

      if (!version) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Version not found' })
      }

      const { data: current } = await ctx.supabase
        .from('content_items')
        .select('task_id')
        .eq('id', input.contentItemId)
        .single()
      const taskBefore = current ? await loadEditedTask(current.task_id) : null

      const { data, error } = await ctx.supabase
        .from('content_items')
        .update({
          body: version.body,
          media_urls: version.media_urls,
        })
        .eq('id', input.contentItemId)
        .select()
        .single<ContentItemRow>()

      if (error) throw taskWriteError(error)
      const sentBackToReview = await reportReopenedReview(taskBefore, ctx.orgId, ctx.user.id)
      return { ...data, sentBackToReview }
    }),
})
