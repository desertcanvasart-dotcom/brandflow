import type { SupabaseClient } from '@supabase/supabase-js'
import { logActivity } from '@/lib/activity/log'
import { createNotifications } from '@/lib/notifications/create'
import type { Database } from '@/types/database'

type TaskStatus = Database['public']['Enums']['task_status']

/**
 * What happens around a task whose status just changed: an activity-log
 * entry, a notification to its assignee and reviewer, and a chat line when
 * it is done. Shared by task.update (Kanban, task panel) and content.approve
 * (the Queue's Approve buttons) so a status change is recorded the same way
 * whichever screen made it.
 *
 * Call it only after the status was actually written, and only when it
 * differs from the old one.
 */
export function recordTaskStatusChange(params: {
  supabase: SupabaseClient<Database>
  orgId: string
  actorId: string
  task: {
    id: string
    title: string
    project_id: string
    status: TaskStatus
    assignee_id: string | null
    reviewer_id: string | null
  }
  projectName: string
  newStatus: TaskStatus
}): void {
  const { supabase, orgId, actorId, task, projectName, newStatus } = params
  const metadata = { taskTitle: task.title, projectName, oldStatus: task.status, newStatus }

  logActivity({
    supabase,
    orgId,
    actorId,
    action: 'status_changed',
    entityType: 'task',
    entityId: task.id,
    projectId: task.project_id,
    metadata,
  })

  const recipients = [task.assignee_id, task.reviewer_id].filter((id): id is string => !!id)
  if (recipients.length > 0) {
    createNotifications({
      supabase,
      orgId,
      actorId,
      recipientUserIds: recipients,
      type: 'task_status_changed',
      title: `"${task.title}" status changed to ${newStatus.replace(/_/g, ' ')}`,
      body: `In project ${projectName}`,
      link: `/projects/${task.project_id}?task=${task.id}`,
      metadata,
    })
  }

  if (newStatus === 'done' && task.project_id) {
    import('@/lib/chat/system-message').then(({ insertSystemMessage }) =>
      insertSystemMessage({
        supabase,
        projectId: task.project_id,
        event: 'task_completed',
        content: `Task "${task.title}" has been marked as done`,
      })
    ).catch(() => {})
  }
}
