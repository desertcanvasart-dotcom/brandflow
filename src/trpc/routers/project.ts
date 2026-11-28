import { z } from 'zod/v4'
import { TRPCError } from '@trpc/server'
import { createTRPCRouter, orgProcedure, managerProcedure } from '../init'
import { slugify } from '@/lib/utils'
import { provisionProject, resolveWorkflowTemplate } from '@/lib/projects/provision'
import { ensureStandingProject, StandingProjectError } from '@/lib/projects/standing'
import type { Database } from '@/types/database'

type ProjectRow = Database['public']['Tables']['projects']['Row']

export const projectRouter = createTRPCRouter({
  list: orgProcedure
    .input(z.object({
      brandId: z.string().uuid().optional(),
      type: z.enum(['content_ops', 'web_build', 'full_service']).optional(),
      status: z.enum(['draft', 'active', 'paused', 'completed', 'archived']).optional(),
      search: z.string().optional(),
      // Standing projects (047) are the permanent per-brand content homes.
      // 'include' (the default) keeps every picker, the Kanban, Calendar and
      // Queue seeing them; the Timeline and the Projects list pass 'exclude'
      // so they don't clutter client work.
      standing: z.enum(['include', 'exclude', 'only']).optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      let query = ctx.supabase
        .from('projects')
        .select('*, brands(name, logo_url)')
        .eq('organization_id', ctx.orgId)
        .order('updated_at', { ascending: false })

      if (input?.brandId) query = query.eq('brand_id', input.brandId)
      if (input?.type) query = query.eq('type', input.type)
      if (input?.status) query = query.eq('status', input.status)
      if (input?.search) query = query.ilike('name', `%${input.search}%`)
      if (input?.standing === 'exclude') query = query.eq('is_standing', false)
      if (input?.standing === 'only') query = query.eq('is_standing', true)

      const { data } = await query.returns<(ProjectRow & { brands: { name: string; logo_url: string | null } })[]>()
      return data ?? []
    }),

  // ── Lightweight per-project stats for enriched list view ──
  listStats: orgProcedure.query(async ({ ctx }) => {
    // 1. Get all org project IDs
    const { data: projects } = await ctx.supabase
      .from('projects')
      .select('id')
      .eq('organization_id', ctx.orgId)

    if (!projects?.length) return []
    const projectIds = projects.map((p) => p.id)

    // 2. Get all tasks for these projects
    const { data: tasks } = await ctx.supabase
      .from('tasks')
      .select('project_id, status, due_date, assignee_id')
      .in('project_id', projectIds)

    // 3. Get org members for team avatars
    const { data: members } = await ctx.supabase
      .from('organization_members')
      .select('user_id, display_name, avatar_url')
      .eq('organization_id', ctx.orgId)
      .eq('is_active', true)

    // 3b. Rosters. These are what the avatars now show; the assignee set
    // gathered below is only the fallback for a project nobody has staffed.
    const { data: rosterRows } = await ctx.supabase
      .from('project_members')
      .select('project_id, user_id')
      .in('project_id', projectIds)

    const rosterByProject = new Map<string, string[]>()
    for (const r of rosterRows ?? []) {
      const list = rosterByProject.get(r.project_id)
      if (list) list.push(r.user_id)
      else rosterByProject.set(r.project_id, [r.user_id])
    }

    const memberMap = new Map(
      (members ?? []).map((m) => [
        m.user_id,
        { displayName: m.display_name ?? 'Unknown', avatarUrl: m.avatar_url as string | null },
      ])
    )

    // 4. Aggregate per project
    const now = new Date().toISOString()
    const DONE = ['done', 'published']

    const statsMap: Record<
      string,
      { total: number; completed: number; inProgress: number; overdue: number; assignees: Set<string> }
    > = {}

    for (const t of tasks ?? []) {
      if (!statsMap[t.project_id]) {
        statsMap[t.project_id] = { total: 0, completed: 0, inProgress: 0, overdue: 0, assignees: new Set() }
      }
      const s = statsMap[t.project_id]
      s.total++
      if (DONE.includes(t.status)) s.completed++
      if (t.status === 'in_progress') s.inProgress++
      if (t.due_date && t.due_date < now && !DONE.includes(t.status)) s.overdue++
      if (t.assignee_id) s.assignees.add(t.assignee_id)
    }

    // 5. Build return array
    return projectIds.map((pid) => {
      const s = statsMap[pid] ?? { total: 0, completed: 0, inProgress: 0, overdue: 0, assignees: new Set<string>() }
      const percent = s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0

      // Roster first, assignees only where there is no roster. Filtered
      // through memberMap so someone deactivated or gone from the org drops
      // out of the avatars rather than rendering as "Unknown".
      const team = (rosterByProject.get(pid) ?? Array.from(s.assignees))
        .filter((uid) => memberMap.has(uid))

      const teamMembers = team
        .slice(0, 3)
        .map((uid) => ({
          userId: uid,
          displayName: memberMap.get(uid)!.displayName,
          avatarUrl: memberMap.get(uid)!.avatarUrl,
        }))

      return {
        projectId: pid,
        total: s.total,
        completed: s.completed,
        inProgress: s.inProgress,
        overdue: s.overdue,
        percent,
        teamMembers,
        // Must count the same set the avatars come from — it drives the "+N"
        // overflow badge next to them.
        totalAssignees: team.length,
      }
    })
  }),

  getById: orgProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from('projects')
        .select('*, brands(name, logo_url, slug)')
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .single<ProjectRow & { brands: { name: string; logo_url: string | null; slug: string } }>()

      if (error || !data) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' })
      }

      return data
    }),

  create: managerProcedure
    .input(z.object({
      name: z.string().min(1),
      type: z.enum(['content_ops', 'web_build', 'full_service']),
      brandId: z.string().uuid(),
      description: z.string().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const slug = slugify(input.name)

      // Find the default workflow template for this project type
      // For full_service, use content_ops template for the workflow (Kanban)
      const templateType = input.type === 'full_service' ? 'content_ops' : input.type
      const template = await resolveWorkflowTemplate(ctx.supabase, ctx.orgId, templateType)

      // Create the project
      const { data: project, error } = await ctx.supabase
        .from('projects')
        .insert({
          organization_id: ctx.orgId,
          brand_id: input.brandId,
          workflow_template_id: template?.id ?? null,
          type: input.type,
          name: input.name,
          slug,
          description: input.description ?? null,
          status: 'active' as const,
          start_date: input.startDate ?? null,
          end_date: input.endDate ?? null,
          created_by: ctx.user.id,
        })
        .select()
        .single<ProjectRow>()

      if (error || !project) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error?.message ?? 'Failed to create project',
        })
      }

      // Roster (creator as lead), meeting room, chat channel, audit entry.
      await provisionProject(ctx.supabase, { orgId: ctx.orgId, actorId: ctx.user.id, project })

      // For web_build and full_service projects, auto-create phases
      if (input.type === 'web_build' || input.type === 'full_service') {
        // For full_service, fetch the web_build template for phases
        const phaseTemplate = input.type === 'full_service'
          ? await resolveWorkflowTemplate(ctx.supabase, ctx.orgId, 'web_build')
          : template

        if (phaseTemplate) {
          const stages = phaseTemplate.stages as unknown as Array<{ name: string; description?: string }>
          if (stages && stages.length > 0) {
            const phaseInserts = stages.map((stage, i) => ({
              project_id: project.id,
              name: stage.name,
              description: stage.description ?? null,
              sort_order: i,
            }))
            await ctx.supabase.from('phases').insert(phaseInserts)
          }
        }
      }

      return project
    }),

  // Returns the brand's standing project, creating it on first call.
  // Manager-only because it can create; the org comes from the session and
  // a brand from another org is NOT_FOUND.
  ensureStanding: managerProcedure
    .input(z.object({ brandId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const { project } = await ensureStandingProject(ctx.supabase, {
          orgId: ctx.orgId,
          brandId: input.brandId,
          actorId: ctx.user.id,
        })
        return project
      } catch (err) {
        if (err instanceof StandingProjectError) {
          throw new TRPCError({
            code: err.code === 'BRAND_NOT_FOUND' ? 'NOT_FOUND' : 'INTERNAL_SERVER_ERROR',
            message: err.message,
          })
        }
        throw err
      }
    }),

  update: managerProcedure
    .input(z.object({
      id: z.string().uuid(),
      name: z.string().min(1).optional(),
      description: z.string().optional(),
      status: z.enum(['draft', 'active', 'paused', 'completed', 'archived']).optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const updates: Record<string, unknown> = {}
      if (input.name) {
        updates.name = input.name
        updates.slug = slugify(input.name)
      }
      if (input.description !== undefined) updates.description = input.description || null
      if (input.status) updates.status = input.status
      if (input.startDate !== undefined) updates.start_date = input.startDate || null
      if (input.endDate !== undefined) updates.end_date = input.endDate || null

      // A standing project is always active (047 enforces it with a CHECK);
      // refuse here too so the user gets a readable error, not a 500.
      if (input.status && input.status !== 'active') {
        const { data: current } = await ctx.supabase
          .from('projects')
          .select('is_standing')
          .eq('id', input.id)
          .eq('organization_id', ctx.orgId)
          .maybeSingle<{ is_standing: boolean }>()
        if (current?.is_standing) {
          throw new TRPCError({
            code: 'BAD_REQUEST',
            message: 'The ongoing content project for a brand is always active and cannot be completed, paused or archived.',
          })
        }
      }

      const { data, error } = await ctx.supabase
        .from('projects')
        .update(updates)
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .select()
        .single<ProjectRow>()

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      return data
    }),

  delete: managerProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { error } = await ctx.supabase
        .from('projects')
        .delete()
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      return { success: true }
    }),
})
