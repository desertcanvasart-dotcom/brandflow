import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { publishToFacebook, publishToInstagram } from '@/lib/social/meta'
import { publishTweet } from '@/lib/social/twitter'
import { publishToLinkedIn } from '@/lib/social/linkedin'
import { isTokenExpired, refreshConnectionToken } from '@/lib/social/oauth'
import { createNotification } from '@/lib/notifications/create'
import type { SocialPublishRequest } from '@/lib/social/types'
import type { Json } from '@/types/database'

const MAX_BATCH_SIZE = 50
const MAX_RETRIES = 3

/**
 * These notifications originate from the cron, not a person. `createNotification`
 * only uses `actorId` to avoid notifying someone about their own action, and no
 * real user id can equal this sentinel, so the recipient is always notified.
 */
const SYSTEM_ACTOR_ID = 'system'

export async function GET(req: NextRequest) {
  // Verify cron secret
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const stats = { processed: 0, succeeded: 0, failed: 0, skipped: 0 }

    // -----------------------------------------------------------------------
    // Step 1: Find content items that are ready to publish
    // -----------------------------------------------------------------------
    const { data: readyItems } = await supabaseAdmin
      .from('content_items')
      .select('task_id')
      .lte('scheduled_at', new Date().toISOString())
      .is('published_at', null)
      .limit(MAX_BATCH_SIZE)

    if (!readyItems?.length) {
      return NextResponse.json(stats)
    }

    const readyTaskIds = [...new Set(readyItems.map((item) => item.task_id))]

    // -----------------------------------------------------------------------
    // Step 2: Atomically claim tasks by setting status to 'publishing'
    //         Only tasks currently in 'scheduled' status can be claimed.
    //         This prevents duplicate publishes if the cron fires twice.
    // -----------------------------------------------------------------------
    const { data: claimedTasks } = await supabaseAdmin
      .from('tasks')
      .update({ status: 'publishing' })
      .in('id', readyTaskIds)
      .eq('status', 'scheduled')
      .select('id')

    if (!claimedTasks?.length) {
      return NextResponse.json(stats)
    }

    const claimedTaskIds = claimedTasks.map((t) => t.id)

    // -----------------------------------------------------------------------
    // Step 3: Fetch content items for claimed tasks
    // -----------------------------------------------------------------------
    const { data: contentItems } = await supabaseAdmin
      .from('content_items')
      .select('*')
      .in('task_id', claimedTaskIds)
      .lte('scheduled_at', new Date().toISOString())
      .is('published_at', null)

    if (!contentItems?.length) {
      // Revert claimed tasks back to scheduled since there's nothing to publish
      await supabaseAdmin
        .from('tasks')
        .update({ status: 'scheduled' })
        .in('id', claimedTaskIds)

      return NextResponse.json(stats)
    }

    // -----------------------------------------------------------------------
    // Step 4: Process each content item
    // -----------------------------------------------------------------------
    for (const item of contentItems) {
      stats.processed++

      try {
        const contentItem = item

        // Fetch the task's project to get brand_id
        const { data: task } = await supabaseAdmin
          .from('tasks')
          .select('id, project_id, assignee_id')
          .eq('id', contentItem.task_id)
          .single()

        if (!task) {
          console.error('[publish-scheduled] Task not found:', contentItem.task_id)
          stats.failed++
          continue
        }

        const { data: project } = await supabaseAdmin
          .from('projects')
          .select('id, brand_id, organization_id')
          .eq('id', task.project_id)
          .single()

        if (!project) {
          console.error('[publish-scheduled] Project not found for task:', contentItem.task_id)
          await revertTaskStatus(contentItem.task_id)
          stats.failed++
          continue
        }

        // Look up social connection for brand + platform
        const { data: connection } = await supabaseAdmin
          .from('social_connections')
          .select('*')
          .eq('brand_id', project.brand_id)
          .eq('platform', contentItem.platform)
          .eq('is_active', true)
          .single()

        if (!connection) {
          console.warn(
            `[publish-scheduled] No active ${contentItem.platform} connection for brand ${project.brand_id}`,
          )
          await revertTaskStatus(contentItem.task_id)

          // Create notification for missing connection
          if (task.assignee_id) {
            await createNotification({
              supabase: supabaseAdmin,
              orgId: project.organization_id,
              recipientUserId: task.assignee_id,
              actorId: SYSTEM_ACTOR_ID,
              type: 'social_publish_failed',
              title: 'Publishing skipped — no social connection',
              body: `No active ${contentItem.platform} connection found. Please reconnect the account.`,
              link: `/brands/${project.brand_id}`,
              metadata: {
                task_id: task.id,
                content_item_id: contentItem.id,
                platform: contentItem.platform,
                reason: 'no_active_connection',
              },
            })
          }

          stats.skipped++
          continue
        }

        const conn = connection

        // Check token expiry and refresh if needed
        if (isTokenExpired(conn.token_expires_at)) {
          const refreshResult = await refreshConnectionToken({
            id: conn.id,
            platform: conn.platform,
            access_token: conn.access_token,
            refresh_token: conn.refresh_token,
            token_expires_at: conn.token_expires_at,
            page_access_token: conn.page_access_token,
            platform_page_id: conn.platform_page_id,
            is_active: conn.is_active,
          })

          if (!refreshResult) {
            console.error(
              `[publish-scheduled] Token refresh failed for connection ${conn.id}`,
            )
            await revertTaskStatus(contentItem.task_id)

            if (task.assignee_id) {
              await createNotification({
                supabase: supabaseAdmin,
                orgId: project.organization_id,
                recipientUserId: task.assignee_id,
                actorId: SYSTEM_ACTOR_ID,
                type: 'social_publish_failed',
                title: 'Publishing failed — token expired',
                body: `The ${contentItem.platform} token has expired and could not be refreshed. Please reconnect.`,
                link: `/brands/${project.brand_id}`,
                metadata: {
                  task_id: task.id,
                  content_item_id: contentItem.id,
                  platform: contentItem.platform,
                  reason: 'token_refresh_failed',
                },
              })
            }

            stats.failed++
            continue
          }

          // Update local reference with refreshed tokens
          conn.access_token = refreshResult.accessToken
          if (refreshResult.pageAccessToken) {
            conn.page_access_token = refreshResult.pageAccessToken
          }
        }

        // Strip HTML from body
        const plainText = contentItem.body
          ? contentItem.body.replace(/<[^>]+>/g, '')
          : ''

        // Build publish request
        const publishRequest: SocialPublishRequest = {
          text: plainText,
          mediaUrls: contentItem.media_urls ?? undefined,
          hashtags: contentItem.hashtags ?? undefined,
          platform: contentItem.platform,
        }

        // Dispatch to the appropriate platform publisher
        let result
        switch (contentItem.platform) {
          case 'facebook':
            result = await publishToFacebook(
              conn.platform_page_id ?? '',
              conn.page_access_token ?? '',
              publishRequest,
            )
            break

          case 'instagram':
            result = await publishToInstagram(
              ((conn.metadata ?? {}) as { instagram_business_account_id?: string })
                .instagram_business_account_id ?? '',
              conn.page_access_token ?? '',
              publishRequest,
            )
            break

          case 'twitter':
            result = await publishTweet(conn.access_token, publishRequest)
            break

          case 'linkedin':
            result = await publishToLinkedIn(
              conn.platform_page_id ?? '',
              conn.access_token,
              publishRequest,
            )
            break

          default:
            console.warn(`[publish-scheduled] Unsupported platform: ${contentItem.platform}`)
            await revertTaskStatus(contentItem.task_id)
            stats.skipped++
            continue
        }

        // Handle publish result
        if (result.success) {
          // Update content item with published info
          await supabaseAdmin
            .from('content_items')
            .update({
              published_at: new Date().toISOString(),
              published_url: result.platformPostUrl ?? null,
              metadata: {
                ...((contentItem.metadata ?? {}) as { [key: string]: Json | undefined }),
                platform_post_id: result.platformPostId ?? null,
              },
            })
            .eq('id', contentItem.id)

          // Update task status to published
          await supabaseAdmin
            .from('tasks')
            .update({ status: 'published' })
            .eq('id', contentItem.task_id)

          // Insert success log
          await supabaseAdmin.from('publish_log').insert({
            content_item_id: contentItem.id,
            organization_id: project.organization_id,
            social_connection_id: conn.id,
            platform: contentItem.platform,
            status: 'success',
            platform_post_id: result.platformPostId ?? null,
            platform_post_url: result.platformPostUrl ?? null,
            completed_at: new Date().toISOString(),
          })

          // Notify assignee of successful publish
          if (task.assignee_id) {
            await createNotification({
              supabase: supabaseAdmin,
              orgId: project.organization_id,
              recipientUserId: task.assignee_id,
              actorId: SYSTEM_ACTOR_ID,
              type: 'social_published',
              title: 'Content published successfully',
              body: `Your ${contentItem.platform} post has been published.`,
              link: result.platformPostUrl ?? `/projects/${project.id}`,
              metadata: {
                task_id: task.id,
                content_item_id: contentItem.id,
                platform: contentItem.platform,
                platform_post_id: result.platformPostId ?? null,
                platform_post_url: result.platformPostUrl ?? null,
              },
            })
          }

          stats.succeeded++
        } else {
          // Publish failed — check retry count
          const { data: previousLogs } = await supabaseAdmin
            .from('publish_log')
            .select('retry_count')
            .eq('content_item_id', contentItem.id)
            .eq('status', 'failed')
            .order('attempted_at', { ascending: false })
            .limit(1)

          const lastRetryCount = previousLogs?.[0]?.retry_count ?? 0
          const newRetryCount = lastRetryCount + 1

          if (newRetryCount >= MAX_RETRIES) {
            // Permanent failure — max retries exceeded
            await revertTaskStatus(contentItem.task_id)

            await supabaseAdmin.from('publish_log').insert({
              content_item_id: contentItem.id,
              organization_id: project.organization_id,
              social_connection_id: conn.id,
              platform: contentItem.platform,
              status: 'failed',
              error_message: result.error ?? 'Unknown error',
              retry_count: newRetryCount,
              metadata: { is_permanent_failure: true },
            })

            if (task.assignee_id) {
              await createNotification({
                supabase: supabaseAdmin,
                orgId: project.organization_id,
                recipientUserId: task.assignee_id,
                actorId: SYSTEM_ACTOR_ID,
                type: 'social_publish_failed',
                title: 'Publishing permanently failed',
                body: `Failed to publish to ${contentItem.platform} after ${MAX_RETRIES} attempts: ${result.error ?? 'Unknown error'}`,
                link: `/projects/${project.id}`,
                metadata: {
                  task_id: task.id,
                  content_item_id: contentItem.id,
                  platform: contentItem.platform,
                  reason: 'publish_failed',
                  retry_count: newRetryCount,
                  is_permanent_failure: true,
                  error: result.error ?? 'Unknown error',
                },
              })
            }
          } else {
            // Recoverable failure — revert for retry
            await revertTaskStatus(contentItem.task_id)

            await supabaseAdmin.from('publish_log').insert({
              content_item_id: contentItem.id,
              organization_id: project.organization_id,
              social_connection_id: conn.id,
              platform: contentItem.platform,
              status: 'failed',
              error_message: result.error ?? 'Unknown error',
              retry_count: newRetryCount,
              metadata: { is_permanent_failure: false },
            })

            if (task.assignee_id) {
              await createNotification({
                supabase: supabaseAdmin,
                orgId: project.organization_id,
                recipientUserId: task.assignee_id,
                actorId: SYSTEM_ACTOR_ID,
                type: 'social_publish_failed',
                title: 'Publishing failed — will retry',
                body: `Failed to publish to ${contentItem.platform} (attempt ${newRetryCount}/${MAX_RETRIES}): ${result.error ?? 'Unknown error'}`,
                link: `/projects/${project.id}`,
                metadata: {
                  task_id: task.id,
                  content_item_id: contentItem.id,
                  platform: contentItem.platform,
                  reason: 'publish_failed',
                  retry_count: newRetryCount,
                  is_permanent_failure: false,
                  error: result.error ?? 'Unknown error',
                },
              })
            }
          }

          stats.failed++
        }
      } catch (error) {
        console.error('[publish-scheduled] Error processing content item:', item.id, error)
        // Revert task status on unexpected errors
        await revertTaskStatus(item.task_id).catch(() => {})
        stats.failed++
      }
    }

    return NextResponse.json(stats)
  } catch (error) {
    console.error('[publish-scheduled] Cron failed:', error)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Revert a task from 'publishing' back to 'scheduled' */
async function revertTaskStatus(taskId: string) {
  await supabaseAdmin
    .from('tasks')
    .update({ status: 'scheduled' })
    .eq('id', taskId)
    .eq('status', 'publishing')
}
