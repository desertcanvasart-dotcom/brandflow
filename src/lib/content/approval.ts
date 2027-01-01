import { TRPCError } from '@trpc/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

type TaskStatus = Database['public']['Enums']['task_status']
type ContentItemRow = Database['public']['Tables']['content_items']['Row']

/**
 * The statuses a post may go out from. "Scheduled" counts because only an
 * approved post can be scheduled. Who may approve is enforced in the database
 * (migration 050); this decides what an approval lets you do.
 */
export const PUBLISHABLE_STATUSES = ['approved', 'scheduled'] as const satisfies readonly TaskStatus[]

/** Why this post cannot go out right now, or null when it can. */
export function publishBlocker(taskStatus: TaskStatus, publishedAt: string | null): string | null {
  if (publishedAt) return 'This post has already been published.'
  if ((PUBLISHABLE_STATUSES as readonly TaskStatus[]).includes(taskStatus)) return null
  if (taskStatus === 'publishing') return 'This post is being published right now.'
  return 'This post needs approval first. Ask a manager or admin to approve it.'
}

export const PLATFORM_NEEDED = 'Choose a platform for this post first. Open it, go to Content and set Platform.'

/** "Other" means nobody has chosen yet, so there is nowhere for the post to go. */
export function requirePlatform(item: Pick<ContentItemRow, 'platform'>): void {
  if (item.platform === 'other') throw new TRPCError({ code: 'PRECONDITION_FAILED', message: PLATFORM_NEEDED })
}

export interface PublishableItem {
  item: ContentItemRow
  task: { id: string; status: TaskStatus; project_id: string }
  brandId: string
}

/** Load a content item from the caller's org, refusing one that may not go out. */
export async function requirePublishable(
  supabase: SupabaseClient<Database>,
  orgId: string,
  contentItemId: string,
): Promise<PublishableItem> {
  const { data } = await supabase
    .from('content_items')
    .select('*, tasks!inner(id, status, project_id, projects!inner(organization_id, brand_id))')
    .eq('id', contentItemId)
    .maybeSingle<ContentItemRow & {
      tasks: { id: string; status: TaskStatus; project_id: string; projects: { organization_id: string; brand_id: string } }
    }>()

  if (!data || data.tasks.projects.organization_id !== orgId) {
    throw new TRPCError({ code: 'NOT_FOUND', message: 'Content item not found' })
  }
  const { tasks, ...item } = data
  const blocker = publishBlocker(tasks.status, item.published_at)
  if (blocker) throw new TRPCError({ code: 'PRECONDITION_FAILED', message: blocker })

  return {
    item,
    task: { id: tasks.id, status: tasks.status, project_id: tasks.project_id },
    brandId: tasks.projects.brand_id,
  }
}

/** Turns the database's approval refusal (050) into a readable 403. */
export function taskWriteError(error: { code?: string; message: string }): TRPCError {
  return new TRPCError({
    code: error.code === '42501' ? 'FORBIDDEN' : 'INTERNAL_SERVER_ERROR',
    message: error.message,
  })
}
