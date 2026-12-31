import { z } from 'zod/v4'
import { TRPCError } from '@trpc/server'
import { createTRPCRouter, authedProcedure, managerProcedure } from '../init'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { logActivity } from '@/lib/activity/log'
import { notifyReviewers } from '@/lib/content/review-notify'
import { toPlainText } from '@/lib/content/plain-text'
import type { Database } from '@/types/database'

type BrandRow = Database['public']['Tables']['brands']['Row']
type TaskRow = Database['public']['Tables']['tasks']['Row']
type DeliverableRow = Database['public']['Tables']['deliverables']['Row']
type PhaseRow = Database['public']['Tables']['phases']['Row']
type ClientAccessRow = Database['public']['Tables']['client_access']['Row']

/**
 * The client access routes write with the service role, so this is the only
 * thing stopping a manager from granting access to another agency's brand,
 * which would let them read it and now approve its posts.
 */
async function requireOwnBrand(orgId: string, brandId: string) {
  const { data } = await supabaseAdmin
    .from('brands')
    .select('id')
    .eq('id', brandId)
    .eq('organization_id', orgId)
    .maybeSingle()
  if (!data) throw new TRPCError({ code: 'NOT_FOUND', message: 'Brand not found' })
}

/**
 * Record a client's decision on a task waiting for them.
 *
 * Clients belong to no agency, so RLS gives them no write on tasks or
 * comments. The old code wrote as the client: it matched no rows, returned no
 * error, and told them it had worked. This checks client_access itself, then
 * writes with the service role. The update is conditional on client_review, so
 * a client can only ever act on what they were actually asked about.
 */
async function recordClientDecision(params: {
  userId: string
  taskId: string
  newStatus: 'approved' | 'in_progress'
  comment?: string
}) {
  const { userId, taskId, newStatus, comment } = params
  const { data: task } = await supabaseAdmin
    .from('tasks')
    .select('id, title, project_id, assignee_id, reviewer_id, projects!inner(name, brand_id, organization_id)')
    .eq('id', taskId)
    .maybeSingle<Pick<TaskRow, 'id' | 'title' | 'project_id' | 'assignee_id' | 'reviewer_id'> & {
      projects: { name: string; brand_id: string; organization_id: string }
    }>()

  const { data: access } = task
    ? await supabaseAdmin
        .from('client_access')
        .select('permissions')
        .eq('user_id', userId)
        .eq('brand_id', task.projects.brand_id)
        .limit(1)
    : { data: null }
  // One answer for both, so ids from other brands cannot be probed.
  if (!task || !access?.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'Item not found' })

  // Defaults to true in the schema; only an explicit false withholds it.
  const permissions = access[0].permissions as { can_approve?: boolean } | null
  if (newStatus === 'approved' && permissions?.can_approve === false) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'You can comment on this brand, but not approve.' })
  }

  const { data: updated, error } = await supabaseAdmin
    .from('tasks')
    .update({ status: newStatus })
    .eq('id', task.id)
    .eq('status', 'client_review')
    .select('id')
  if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
  if (!updated.length) {
    throw new TRPCError({ code: 'CONFLICT', message: 'This item is no longer waiting for your review.' })
  }

  const text = comment?.trim()
  if (text) {
    const { error: commentError } = await supabaseAdmin.from('comments').insert({
      task_id: task.id,
      author_id: userId,
      body: text,
      is_internal: false,
    })
    // The decision is saved, and the notification below still carries the words.
    if (commentError) console.error('[portal] Client comment not saved:', commentError.message)
  }

  const orgId = task.projects.organization_id
  await logActivity({
    supabase: supabaseAdmin,
    orgId,
    actorId: userId,
    action: 'status_changed',
    entityType: 'task',
    entityId: task.id,
    projectId: task.project_id,
    metadata: {
      taskTitle: task.title,
      projectName: task.projects.name,
      oldStatus: 'client_review',
      newStatus,
      byClient: true,
    },
  })
  await notifyReviewers({
    orgId,
    actorId: userId,
    task,
    title: newStatus === 'approved' ? `Client approved "${task.title}"` : `Client requested changes to "${task.title}"`,
    body: text || `In project ${task.projects.name}`,
  })
  return { success: true }
}

export const portalRouter = createTRPCRouter({
  // Admin: list client access for a brand
  listAccess: managerProcedure
    .input(z.object({ brandId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data } = await ctx.supabase
        .from('client_access')
        .select('*')
        .eq('brand_id', input.brandId)
        .order('created_at', { ascending: false })
        .returns<ClientAccessRow[]>()

      return data ?? []
    }),

  // Admin: grant client access to a brand by email
  grantAccess: managerProcedure
    .input(z.object({
      brandId: z.string().uuid(),
      email: z.string().email(),
    }))
    .mutation(async ({ ctx, input }) => {
      await requireOwnBrand(ctx.orgId, input.brandId)

      // Find the user by email
      const { data: { users } } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 })
      const targetUser = users.find((u) => u.email?.toLowerCase() === input.email.toLowerCase())

      if (!targetUser) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'No user found with that email. They must sign up first.' })
      }

      // Check if access already exists
      const { data: existing } = await ctx.supabase
        .from('client_access')
        .select('id')
        .eq('user_id', targetUser.id)
        .eq('brand_id', input.brandId)
        .single()

      if (existing) {
        throw new TRPCError({ code: 'CONFLICT', message: 'User already has access to this brand' })
      }

      const { data, error } = await supabaseAdmin
        .from('client_access')
        .insert({
          user_id: targetUser.id,
          brand_id: input.brandId,
        })
        .select()
        .single<ClientAccessRow>()

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      return data
    }),

  // Admin: revoke client access
  revokeAccess: managerProcedure
    .input(z.object({ accessId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { data: grant } = await supabaseAdmin
        .from('client_access')
        .select('brand_id')
        .eq('id', input.accessId)
        .maybeSingle()
      if (!grant) throw new TRPCError({ code: 'NOT_FOUND', message: 'Access not found' })
      await requireOwnBrand(ctx.orgId, grant.brand_id)

      const { error } = await supabaseAdmin
        .from('client_access')
        .delete()
        .eq('id', input.accessId)

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      return { success: true }
    }),

  // Get brands this client has access to
  getBrands: authedProcedure.query(async ({ ctx }) => {
    const { data: access } = await ctx.supabase
      .from('client_access')
      .select('*, brands(*)')
      .eq('user_id', ctx.user!.id)
      .returns<(Database['public']['Tables']['client_access']['Row'] & { brands: BrandRow })[]>()

    return (access ?? []).map((a) => a.brands).filter(Boolean)
  }),

  // Get content items pending client review for a brand
  getContentQueue: authedProcedure
    .input(z.object({ brandId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      // Verify client has access to this brand
      const { data: access } = await ctx.supabase
        .from('client_access')
        .select('id')
        .eq('user_id', ctx.user!.id)
        .eq('brand_id', input.brandId)
        .single()

      if (!access) {
        throw new TRPCError({ code: 'FORBIDDEN', message: 'No access to this brand' })
      }

      // Get tasks in client_review status for this brand's projects
      const { data } = await ctx.supabase
        .from('tasks')
        .select('*, deliverables(*), projects!inner(brand_id)')
        .eq('status', 'client_review')
        .eq('projects.brand_id', input.brandId)
        .order('updated_at', { ascending: false })
        .returns<(TaskRow & {
          deliverables: DeliverableRow[]
          projects: { brand_id: string }
        })[]>()
      const tasks = data ?? []
      if (tasks.length === 0) return []

      // Clients have no RLS read on content_items, so they were asked to approve
      // posts they could not see. Read here, for tasks they were just allowed to
      // read, and only the parts meant for them: metadata holds internal notes.
      const { data: items, error } = await supabaseAdmin
        .from('content_items')
        .select('id, task_id, platform, body, hashtags, media_urls')
        .in('task_id', tasks.map((t) => t.id))
        .order('created_at')
      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })

      return tasks.map((task) => ({
        ...task,
        content_items: items
          .filter((i) => i.task_id === task.id)
          .map((i) => ({
            id: i.id,
            platform: i.platform,
            text: toPlainText(i.body),
            hashtags: i.hashtags ?? [],
            mediaUrls: i.media_urls ?? [],
          })),
      }))
    }),

  // Get project milestones for a brand
  getProjectMilestones: authedProcedure
    .input(z.object({ brandId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      // Verify access
      const { data: access } = await ctx.supabase
        .from('client_access')
        .select('id')
        .eq('user_id', ctx.user!.id)
        .eq('brand_id', input.brandId)
        .single()

      if (!access) {
        throw new TRPCError({ code: 'FORBIDDEN' })
      }

      const { data: projects } = await ctx.supabase
        .from('projects')
        .select('*, phases(*)')
        .eq('brand_id', input.brandId)
        .in('status', ['active', 'completed'])
        .order('updated_at', { ascending: false })
        .returns<(Database['public']['Tables']['projects']['Row'] & { phases: PhaseRow[] })[]>()

      return projects ?? []
    }),

  approve: authedProcedure
    .input(z.object({
      taskId: z.string().uuid(),
      comment: z.string().max(5000).optional(),
    }))
    .mutation(({ ctx, input }) =>
      recordClientDecision({ userId: ctx.user!.id, taskId: input.taskId, newStatus: 'approved', comment: input.comment }),
    ),

  requestChanges: authedProcedure
    .input(z.object({
      taskId: z.string().uuid(),
      comment: z.string().trim().min(1).max(5000),
    }))
    .mutation(({ ctx, input }) =>
      recordClientDecision({ userId: ctx.user!.id, taskId: input.taskId, newStatus: 'in_progress', comment: input.comment }),
    ),
})
