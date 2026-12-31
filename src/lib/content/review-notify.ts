import { supabaseAdmin } from '@/lib/supabase/admin'
import { createNotifications } from '@/lib/notifications/create'
import type { NotificationType } from '@/types/enums'

/**
 * Tell the people responsible for a post what just happened to it: its
 * assignee and reviewer, plus every active manager and admin, who are the ones
 * able to act. Agent posts have no assignee, so without the managers nobody
 * would hear. The person who caused it is skipped. Never throws.
 */
export async function notifyReviewers(params: {
  orgId: string
  actorId: string
  task: { id: string; project_id: string; assignee_id: string | null; reviewer_id: string | null }
  title: string
  body: string
  type?: NotificationType
}): Promise<void> {
  const { orgId, actorId, task, title, body, type = 'task_status_changed' } = params
  try {
    const { data: managers } = await supabaseAdmin
      .from('organization_members')
      .select('user_id')
      .eq('organization_id', orgId)
      .eq('is_active', true)
      .in('role', ['manager', 'admin'])
    await createNotifications({
      supabase: supabaseAdmin,
      orgId,
      actorId,
      recipientUserIds: [task.assignee_id, task.reviewer_id, ...(managers ?? []).map((m) => m.user_id)]
        .filter((id): id is string => !!id),
      type,
      title,
      body,
      link: `/projects/${task.project_id}?task=${task.id}`,
      metadata: { task_id: task.id },
    })
  } catch (err) {
    console.error('[review] notification failed:', err)
  }
}
