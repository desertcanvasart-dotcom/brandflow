import type { SupabaseClient } from '@supabase/supabase-js'
import { nanoid } from 'nanoid'
import { generateRoomSlug } from '@/lib/utils'
import { logActivity } from '@/lib/activity/log'
import type { Database } from '@/types/database'

type ProjectRow = Database['public']['Tables']['projects']['Row']
type WorkflowRow = Database['public']['Tables']['workflow_templates']['Row']
type ProjectType = ProjectRow['type']

/**
 * The default workflow template for a project type, preferring the org's own
 * template over the shared system default (DECISIONS.md, Decision 3). The
 * org id is always the caller's, never an input from a request body.
 */
export async function resolveWorkflowTemplate(
  supabase: SupabaseClient<Database>,
  orgId: string,
  projectType: ProjectType,
): Promise<WorkflowRow | null> {
  const { data } = await supabase
    .from('workflow_templates')
    .select('*')
    .eq('project_type', projectType)
    .eq('is_default', true)
    .or(`organization_id.eq.${orgId},organization_id.is.null`)
    .order('organization_id', { ascending: false, nullsFirst: false })
    .limit(1)
    .single<WorkflowRow>()
  return data ?? null
}

/**
 * Everything a freshly inserted project gets besides its own row: the
 * creator on the roster as lead, a meeting room, a project chat channel and
 * an audit entry. Shared by project.create and ensureStandingProject so the
 * two kinds of project are provisioned identically.
 *
 * The roster insert is non-fatal on purpose: a project that exists without
 * its roster row is recoverable from the Team tab, a create that rolls back
 * on it is not.
 */
export async function provisionProject(
  supabase: SupabaseClient<Database>,
  params: { orgId: string; actorId: string; project: ProjectRow },
): Promise<void> {
  const { orgId, actorId, project } = params

  const { error: rosterError } = await supabase.from('project_members').insert({
    project_id: project.id,
    user_id: actorId,
    project_role: 'lead',
    added_by: actorId,
  })
  if (rosterError) {
    console.error('[provisionProject] Failed to seed roster:', rosterError.message)
  }

  await supabase.from('meeting_rooms').insert({
    organization_id: orgId,
    project_id: project.id,
    slug: generateRoomSlug(project.name),
    name: `${project.name} Room`,
    livekit_room_id: `room-${nanoid(12)}`,
  })

  await supabase.from('channels').insert({
    organization_id: orgId,
    project_id: project.id,
    name: `#${project.name}`,
    type: 'project' as const,
    created_by: actorId,
  })

  await logActivity({
    supabase,
    orgId,
    actorId,
    action: 'project_created',
    entityType: 'project',
    entityId: project.id,
    projectId: project.id,
    metadata: { name: project.name, type: project.type, isStanding: project.is_standing },
  })
}
