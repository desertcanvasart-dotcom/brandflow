import { z } from 'zod/v4'
import { TRPCError } from '@trpc/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createTRPCRouter, orgProcedure, managerProcedure } from '../init'
import { logActivity } from '@/lib/activity/log'
import type { Database } from '@/types/database'

type ProjectMemberRow = Database['public']['Tables']['project_members']['Row']
type OrgMemberRow = Database['public']['Tables']['organization_members']['Row']

/** The org-member fields any roster view needs. */
type MemberProfile = Pick<
  OrgMemberRow,
  'user_id' | 'display_name' | 'avatar_url' | 'role' | 'job_title' | 'department_id' | 'is_active'
>

const MEMBER_PROFILE_COLUMNS =
  'user_id, display_name, avatar_url, role, job_title, department_id, is_active'

const projectRoleSchema = z.enum(['lead', 'member'])

/**
 * Confirms the project is in the caller's org before anything reads or writes
 * its roster.
 *
 * RLS already scopes project_members by the owning org, so this is not the
 * security boundary — it is what turns a silently-empty result or a no-op
 * write against another org's project id into an explicit 404.
 */
async function assertProjectInOrg(
  ctx: { supabase: SupabaseClient<Database>; orgId: string },
  projectId: string
) {
  const { data } = await ctx.supabase
    .from('projects')
    .select('id')
    .eq('id', projectId)
    .eq('organization_id', ctx.orgId)
    .maybeSingle<{ id: string }>()

  if (!data) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Project not found' })
  }
}

// project_members.user_id is an FK to auth.users, not to organization_members,
// so PostgREST cannot embed the profile. Every read below fetches profiles
// separately and joins in memory, the same way task.listForTimeline resolves
// assignees.
export const projectMemberRouter = createTRPCRouter({
  /**
   * The project's roster in join order, with each person's org profile
   * attached. An empty array means nobody has been staffed yet — see
   * `listAssignable` for what the pickers do with that.
   */
  list: orgProcedure
    .input(z.object({ projectId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      await assertProjectInOrg(ctx, input.projectId)

      const { data: rows } = await ctx.supabase
        .from('project_members')
        .select('*')
        .eq('project_id', input.projectId)
        .order('created_at', { ascending: true })
        .returns<ProjectMemberRow[]>()

      const roster = rows ?? []
      if (roster.length === 0) return []

      const { data: profiles } = await ctx.supabase
        .from('organization_members')
        .select(MEMBER_PROFILE_COLUMNS)
        .eq('organization_id', ctx.orgId)
        .in('user_id', roster.map((r) => r.user_id))
        .returns<MemberProfile[]>()

      const profileMap = new Map((profiles ?? []).map((p) => [p.user_id, p]))

      // A roster row whose profile is gone (member removed from the org
      // entirely) is dropped rather than rendered as "Unknown" — the person
      // is no longer someone this org can assign work to.
      return roster
        .filter((r) => profileMap.has(r.user_id))
        .map((r) => ({
          id: r.id,
          projectId: r.project_id,
          userId: r.user_id,
          projectRole: r.project_role as 'lead' | 'member',
          createdAt: r.created_at,
          profile: profileMap.get(r.user_id)!,
        }))
    }),

  /**
   * Who may be assigned work on this project.
   *
   * The roster when there is one; every active org member when there is not.
   * The fallback is deliberate and load-bearing: 046 adds no access control,
   * so a project nobody has staffed must not present an empty assignee
   * dropdown. It also matches the widening clause 046's header reserves for
   * the day the roster becomes a real boundary, so pickers behave identically
   * across that change.
   */
  listAssignable: orgProcedure
    .input(z.object({ projectId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data: rows } = await ctx.supabase
        .from('project_members')
        .select('user_id')
        .eq('project_id', input.projectId)
        .returns<Pick<ProjectMemberRow, 'user_id'>[]>()

      const rosterIds = (rows ?? []).map((r) => r.user_id)

      let query = ctx.supabase
        .from('organization_members')
        .select(MEMBER_PROFILE_COLUMNS)
        .eq('organization_id', ctx.orgId)
        .eq('is_active', true)
        .order('display_name', { ascending: true })

      if (rosterIds.length > 0) query = query.in('user_id', rosterIds)

      const { data } = await query.returns<MemberProfile[]>()

      return {
        members: data ?? [],
        // Lets a caller tell "narrowed to the roster" from "no roster, so
        // everyone" without re-querying.
        isRostered: rosterIds.length > 0,
      }
    }),

  add: managerProcedure
    .input(z.object({
      projectId: z.string().uuid(),
      userId: z.string().uuid(),
      projectRole: projectRoleSchema.default('member'),
    }))
    .mutation(async ({ ctx, input }) => {
      await assertProjectInOrg(ctx, input.projectId)

      // Only someone already in this org can be staffed. Without this, any
      // uuid would be accepted — project_members.user_id points at
      // auth.users, which spans every tenant on the platform.
      const { data: profile } = await ctx.supabase
        .from('organization_members')
        .select('user_id, display_name, is_active')
        .eq('organization_id', ctx.orgId)
        .eq('user_id', input.userId)
        .maybeSingle<Pick<OrgMemberRow, 'user_id' | 'display_name' | 'is_active'>>()

      if (!profile) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'That person is not a member of this organization.',
        })
      }
      if (!profile.is_active) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That member is deactivated and cannot be added to a project.',
        })
      }

      const { data, error } = await ctx.supabase
        .from('project_members')
        .insert({
          project_id: input.projectId,
          user_id: input.userId,
          project_role: input.projectRole,
          added_by: ctx.user.id,
        })
        .select('*')
        .single<ProjectMemberRow>()

      if (error) {
        // 23505 = unique_violation on (project_id, user_id).
        if (error.code === '23505') {
          throw new TRPCError({
            code: 'CONFLICT',
            message: 'That person is already on this project.',
          })
        }
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      }

      await logActivity({
        supabase: ctx.supabase,
        orgId: ctx.orgId,
        actorId: ctx.user.id,
        action: 'project_member_added',
        entityType: 'project_member',
        entityId: data.id,
        projectId: input.projectId,
        metadata: { userId: input.userId, displayName: profile.display_name, projectRole: input.projectRole },
      })

      return data
    }),

  updateRole: managerProcedure
    .input(z.object({
      projectId: z.string().uuid(),
      userId: z.string().uuid(),
      projectRole: projectRoleSchema,
    }))
    .mutation(async ({ ctx, input }) => {
      await assertProjectInOrg(ctx, input.projectId)

      const { data, error } = await ctx.supabase
        .from('project_members')
        .update({ project_role: input.projectRole })
        .eq('project_id', input.projectId)
        .eq('user_id', input.userId)
        .select('*')
        .maybeSingle<ProjectMemberRow>()

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      if (!data) throw new TRPCError({ code: 'NOT_FOUND', message: 'That person is not on this project.' })

      await logActivity({
        supabase: ctx.supabase,
        orgId: ctx.orgId,
        actorId: ctx.user.id,
        action: 'project_member_role_changed',
        entityType: 'project_member',
        entityId: data.id,
        projectId: input.projectId,
        metadata: { userId: input.userId, projectRole: input.projectRole },
      })

      return data
    }),

  /**
   * Removes someone from the roster.
   *
   * Their tasks are left assigned to them on purpose. Unassigning as a side
   * effect would destroy who-did-what history, and the roster carries no
   * access, so nothing is left dangling by the removal. The Team tab warns
   * about any still-open tasks before calling this.
   */
  remove: managerProcedure
    .input(z.object({ projectId: z.string().uuid(), userId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await assertProjectInOrg(ctx, input.projectId)

      const { data, error } = await ctx.supabase
        .from('project_members')
        .delete()
        .eq('project_id', input.projectId)
        .eq('user_id', input.userId)
        .select('id')
        .maybeSingle<Pick<ProjectMemberRow, 'id'>>()

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      if (!data) throw new TRPCError({ code: 'NOT_FOUND', message: 'That person is not on this project.' })

      await logActivity({
        supabase: ctx.supabase,
        orgId: ctx.orgId,
        actorId: ctx.user.id,
        action: 'project_member_removed',
        entityType: 'project_member',
        entityId: data.id,
        projectId: input.projectId,
        metadata: { userId: input.userId },
      })

      return { success: true }
    }),
})
