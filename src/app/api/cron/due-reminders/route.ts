import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { createNotification } from '@/lib/notifications/create'

/**
 * These reminders originate from the cron, not a person. `createNotification`
 * only uses `actorId` to avoid notifying someone about their own action, and no
 * real user id can equal this sentinel, so the assignee is always notified.
 */
const SYSTEM_ACTOR_ID = 'system'

export async function GET(request: NextRequest) {
  try {
    // --- Auth ---
    const authHeader = request.headers.get('authorization')
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // --- Compute tomorrow's UTC date range ---
    const now = new Date()
    const tomorrowStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
    )
    const tomorrowEnd = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + 1,
        23,
        59,
        59,
        999
      )
    )

    // --- Fetch tasks due tomorrow that are not done/published and have an assignee ---
    const { data: tasks, error: tasksError } = await supabaseAdmin
      .from('tasks')
      .select('id, title, due_date, assignee_id, project_id, projects(id, name, organization_id)')
      .gte('due_date', tomorrowStart.toISOString())
      .lte('due_date', tomorrowEnd.toISOString())
      .not('status', 'in', '("done","published")')
      .not('assignee_id', 'is', null)

    if (tasksError) {
      console.error('[cron/due-reminders] Failed to fetch tasks:', tasksError)
      return NextResponse.json({ error: 'Failed to fetch tasks' }, { status: 500 })
    }

    if (!tasks || tasks.length === 0) {
      return NextResponse.json({ processed: 0 })
    }

    let processed = 0

    for (const task of tasks) {
      const project = task.projects as unknown as {
        id: string
        name: string
        organization_id: string
      } | null

      if (!project) continue

      const assigneeId = task.assignee_id as string

      const taskUrl = `/projects/${task.project_id}?task=${task.id}`
      const dueDateFormatted = new Date(task.due_date as string).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })

      // Routed through the shared helper so the reminder respects channel
      // preferences, quiet hours and digest batching, and reaches push, Slack
      // and webhooks — not just in-app and email.
      await createNotification({
        supabase: supabaseAdmin,
        orgId: project.organization_id,
        recipientUserId: assigneeId,
        actorId: SYSTEM_ACTOR_ID,
        type: 'due_date_approaching',
        title: `Task "${task.title}" is due tomorrow`,
        body: `Your task in ${project.name} is due on ${dueDateFormatted}.`,
        link: taskUrl,
        metadata: {
          taskTitle: task.title,
          projectName: project.name,
          dueDate: dueDateFormatted,
          task_id: task.id,
          project_id: project.id,
        },
      })

      processed++
    }

    return NextResponse.json({ processed })
  } catch (error) {
    console.error('[cron/due-reminders] Unexpected error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
