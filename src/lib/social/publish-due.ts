import { supabaseAdmin } from '@/lib/supabase/admin'
import { isTokenExpired, refreshConnectionToken } from '@/lib/social/oauth'
import { sendPost } from '@/lib/social/send-post'
import { AUTO_PUBLISH_PLATFORMS } from '@/lib/social/platforms'
import { createNotification } from '@/lib/notifications/create'
import { notifyReviewers } from '@/lib/content/review-notify'
import type { SocialPublishResult } from '@/lib/social/types'
import type { Database, Json } from '@/types/database'

type ContentItemRow = Database['public']['Tables']['content_items']['Row']
type TaskStatus = Database['public']['Enums']['task_status']
type DueTask = {
  id: string
  title: string
  project_id: string
  assignee_id: string | null
  reviewer_id: string | null
  projects: { organization_id: string; brand_id: string }
}

/**
 * Publish every scheduled post whose time has come.
 *
 * Run every minute inside the app (src/lib/social/publisher.ts) and, as a
 * backup, by /api/cron/publish-scheduled. Safe to run twice at once: each task
 * is claimed by a conditional update to 'publishing', and only one run wins.
 *
 * A failure is retried after 5 and then 15 minutes. After the third, or at once
 * when no retry could help, the post goes back to Approved without a date, so
 * it leaves the schedule, stays visible in the Queue, and people are told once.
 */

const MAX_TASKS = 50
const MAX_ATTEMPTS = 3
const RETRY_DELAYS_MS = [5 * 60_000, 15 * 60_000]
/** Longer than any real publish. Older claims belong to a process that died. */
const STALE_CLAIM_MS = 15 * 60_000
/** Not a user id, so nobody is skipped as "the person who did it". */
const SYSTEM_ACTOR = 'system'

export interface PublishStats {
  succeeded: number
  retrying: number
  gaveUp: number
  recovered: number
}

/** When a post that has failed this many times may be tried again; null means never. */
export function nextAttemptAt(failures: number, lastFailedAt: string): number | null {
  if (failures >= MAX_ATTEMPTS) return null
  return new Date(lastFailedAt).getTime() + RETRY_DELAYS_MS[failures - 1]
}

export async function publishDuePosts(): Promise<PublishStats> {
  const stats: PublishStats = { succeeded: 0, retrying: 0, gaveUp: 0, recovered: 0 }
  stats.recovered = await recoverInterrupted()

  const now = new Date()
  const { data: due, error } = await supabaseAdmin
    .from('content_items')
    .select('id, task_id, scheduled_at, tasks!inner(status)')
    .eq('tasks.status', 'scheduled')
    // The rest wait, still scheduled, for a person to post them.
    .in('platform', [...AUTO_PUBLISH_PLATFORMS])
    .lte('scheduled_at', now.toISOString())
    .is('published_at', null)
    .order('scheduled_at')
    .limit(MAX_TASKS)
  if (error) throw new Error(`Could not read scheduled posts: ${error.message}`)
  if (due.length === 0) return stats

  const failures = await loadFailures(due)
  const ready = due.filter((item) => {
    const past = failures.get(item.id)
    if (!past) return true
    const next = nextAttemptAt(past.count, past.lastAt)
    return next === null || next <= now.getTime()
  })

  for (const taskId of new Set(ready.map((i) => i.task_id))) {
    const itemIds = ready.filter((i) => i.task_id === taskId).map((i) => i.id)
    try {
      await publishTask(taskId, itemIds, failures, stats)
    } catch (err) {
      console.error('[publish] Task failed:', taskId, err)
    }
  }
  return stats
}

/**
 * Failures of the current schedule. Rescheduling starts a fresh count: earlier
 * failures predate the new time, and giving up closes the ones before it.
 */
async function loadFailures(items: { id: string; scheduled_at: string | null }[]) {
  const { data, error } = await supabaseAdmin
    .from('publish_log')
    .select('content_item_id, attempted_at, metadata')
    .in('content_item_id', items.map((i) => i.id))
    .eq('status', 'failed')
    .order('attempted_at')
  // Not knowing would mean retrying without limit.
  if (error) throw new Error(`Could not read publish history: ${error.message}`)

  const scheduledAt = new Map(items.map((i) => [i.id, new Date(i.scheduled_at!).getTime()]))
  const result = new Map<string, { count: number; lastAt: string }>()
  for (const row of data) {
    if (!row.attempted_at || new Date(row.attempted_at).getTime() < scheduledAt.get(row.content_item_id)!) continue
    if ((row.metadata as { is_permanent_failure?: boolean } | null)?.is_permanent_failure) {
      result.delete(row.content_item_id)
      continue
    }
    const count = (result.get(row.content_item_id)?.count ?? 0) + 1
    result.set(row.content_item_id, { count, lastAt: row.attempted_at })
  }
  return result
}

async function publishTask(
  taskId: string,
  itemIds: string[],
  failures: Map<string, { count: number }>,
  stats: PublishStats,
): Promise<void> {
  const { data: claimed } = await supabaseAdmin
    .from('tasks')
    .update({ status: 'publishing' })
    .eq('id', taskId)
    .eq('status', 'scheduled')
    .select('id')
  if (!claimed?.length) return

  let unrecorded = false
  try {
    const { data: task, error: taskError } = await supabaseAdmin
      .from('tasks')
      .select('id, title, project_id, assignee_id, reviewer_id, projects!inner(organization_id, brand_id)')
      .eq('id', taskId)
      .single<DueTask>()
    if (taskError) throw taskError

    // Read after the claim: what was loaded before it may have been edited.
    const { data: items, error: itemsError } = await supabaseAdmin
      .from('content_items')
      .select('*')
      .in('id', itemIds)
      .lte('scheduled_at', new Date().toISOString())
      .is('published_at', null)
    if (itemsError) throw itemsError

    for (const item of items) {
      const { result, connectionId } = await attempt(item, task)
      if (result.success) {
        if (await recordSuccess(item, task, result, connectionId)) stats.succeeded++
        else unrecorded = true
      } else {
        const failed = (failures.get(item.id)?.count ?? 0) + 1
        const giveUp = !!result.errorCode || failed >= MAX_ATTEMPTS
        await recordFailure(item, task, result.error ?? 'Unknown error', failed, giveUp, connectionId)
        if (giveUp) stats.gaveUp++
        else stats.retrying++
      }
    }
  } finally {
    // A post that went out but could not be recorded keeps its claim. Releasing
    // it would post it again; recoverInterrupted hands it to a person instead.
    if (!unrecorded) await settleTask(taskId)
  }
}

async function attempt(
  item: ContentItemRow,
  task: DueTask,
): Promise<{ result: SocialPublishResult; connectionId: string | null }> {
  const { data: connection, error } = await supabaseAdmin
    .from('social_connections')
    .select('*')
    .eq('brand_id', task.projects.brand_id)
    .eq('organization_id', task.projects.organization_id)
    .eq('platform', item.platform)
    .eq('is_active', true)
    .maybeSingle()
  if (error) return { result: { success: false, error: error.message }, connectionId: null }
  if (!connection) {
    return {
      result: {
        success: false,
        error: `No active ${item.platform} account is connected to this brand. Connect it, then schedule the post again.`,
        errorCode: 'NOT_CONNECTED',
      },
      connectionId: null,
    }
  }

  try {
    if (isTokenExpired(connection.token_expires_at)) {
      const refreshed = await refreshConnectionToken(connection)
      if (!refreshed) {
        return {
          result: {
            success: false,
            error: `The ${item.platform} login has expired. Reconnect the account, then schedule the post again.`,
            errorCode: 'TOKEN_EXPIRED',
          },
          connectionId: connection.id,
        }
      }
      connection.access_token = refreshed.accessToken
      if (refreshed.pageAccessToken) connection.page_access_token = refreshed.pageAccessToken
    }
    return { result: await sendPost(item, connection), connectionId: connection.id }
  } catch (err) {
    return {
      result: { success: false, error: err instanceof Error ? err.message : 'Unknown error' },
      connectionId: connection.id,
    }
  }
}

async function recordSuccess(
  item: ContentItemRow,
  task: DueTask,
  result: SocialPublishResult,
  connectionId: string | null,
): Promise<boolean> {
  const { error } = await supabaseAdmin
    .from('content_items')
    .update({
      published_at: new Date().toISOString(),
      published_url: result.platformPostUrl ?? null,
      metadata: {
        ...((item.metadata ?? {}) as { [key: string]: Json | undefined }),
        platform_post_id: result.platformPostId ?? null,
      },
    })
    .eq('id', item.id)
  await supabaseAdmin.from('publish_log').insert({
    content_item_id: item.id,
    organization_id: task.projects.organization_id,
    social_connection_id: connectionId,
    platform: item.platform,
    status: 'success',
    platform_post_id: result.platformPostId ?? null,
    platform_post_url: result.platformPostUrl ?? null,
    completed_at: new Date().toISOString(),
  })
  if (error) {
    console.error('[publish] Posted but not recorded:', item.id, result.platformPostId, error.message)
    return false
  }
  if (task.assignee_id) {
    await createNotification({
      supabase: supabaseAdmin,
      orgId: task.projects.organization_id,
      recipientUserId: task.assignee_id,
      actorId: SYSTEM_ACTOR,
      type: 'social_published',
      title: `"${task.title}" was published`,
      body: `Your ${item.platform} post is live.`,
      link: result.platformPostUrl ?? `/projects/${task.project_id}`,
      metadata: { task_id: task.id, content_item_id: item.id, platform: item.platform },
    })
  }
  return true
}

async function recordFailure(
  item: ContentItemRow,
  task: DueTask,
  message: string,
  failed: number,
  giveUp: boolean,
  connectionId: string | null,
): Promise<void> {
  if (giveUp) {
    // First, because it is what stops the retries.
    const { error } = await supabaseAdmin.from('content_items').update({ scheduled_at: null }).eq('id', item.id)
    if (error) throw error
  }
  const { error } = await supabaseAdmin.from('publish_log').insert({
    content_item_id: item.id,
    organization_id: task.projects.organization_id,
    social_connection_id: connectionId,
    platform: item.platform,
    status: 'failed',
    error_message: message,
    retry_count: failed,
    metadata: { is_permanent_failure: giveUp },
  })
  if (error) console.error('[publish] Failure not logged:', item.id, error.message)
  if (giveUp) {
    await notifyReviewers({
      orgId: task.projects.organization_id,
      actorId: SYSTEM_ACTOR,
      task,
      type: 'social_publish_failed',
      title: `"${task.title}" could not be published`,
      body: message,
    })
  }
}

/** Where a task belongs once its posts have been handled. */
async function settleTask(taskId: string): Promise<void> {
  const { data: items, error } = await supabaseAdmin
    .from('content_items')
    .select('published_at, scheduled_at')
    .eq('task_id', taskId)
  let status: TaskStatus = 'scheduled'
  if (!error) {
    const open = items.filter((i) => !i.published_at)
    if (open.length === 0) status = 'published'
    else if (!open.some((i) => i.scheduled_at)) status = 'approved'
  }
  await supabaseAdmin.from('tasks').update({ status }).eq('id', taskId).eq('status', 'publishing')
}

/**
 * Tasks left in 'publishing' by a process that stopped part-way, a deploy for
 * instance. Whether the post went out is unknowable from here, so it is never
 * sent again automatically: a person is asked to look at the Page first.
 */
async function recoverInterrupted(): Promise<number> {
  const { data: stuck } = await supabaseAdmin
    .from('tasks')
    .select('id, title, project_id, assignee_id, reviewer_id, projects!inner(organization_id, brand_id)')
    .eq('status', 'publishing')
    .lt('updated_at', new Date(Date.now() - STALE_CLAIM_MS).toISOString())
    .returns<DueTask[]>()

  let recovered = 0
  for (const task of stuck ?? []) {
    const { data: released } = await supabaseAdmin
      .from('tasks')
      .update({ status: 'approved' })
      .eq('id', task.id)
      .eq('status', 'publishing')
      .select('id')
    if (!released?.length) continue
    await supabaseAdmin.from('content_items').update({ scheduled_at: null }).eq('task_id', task.id).is('published_at', null)
    await notifyReviewers({
      orgId: task.projects.organization_id,
      actorId: SYSTEM_ACTOR,
      task,
      type: 'social_publish_failed',
      title: `Check whether "${task.title}" was published`,
      body: 'Publishing was interrupted. Look at the account first: if the post is there, mark it as published; if not, schedule it again.',
    })
    recovered++
  }
  return recovered
}
