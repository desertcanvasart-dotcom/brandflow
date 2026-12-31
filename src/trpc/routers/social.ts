import { z } from 'zod/v4'
import { TRPCError } from '@trpc/server'
import { createTRPCRouter, orgProcedure, adminProcedure } from '../init'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { publishToFacebook, publishToInstagram } from '@/lib/social/meta'
import { publishTweet } from '@/lib/social/twitter'
import { publishToLinkedIn } from '@/lib/social/linkedin'
import { isTokenExpired, refreshConnectionToken } from '@/lib/social/oauth'
import { PUBLISHABLE_STATUSES, requirePublishable } from '@/lib/content/approval'
import { ROLE_HIERARCHY } from '@/lib/constants'
import type { UserRole } from '@/types/enums'
import type { SocialPublishRequest, SocialPublishResult } from '@/lib/social/types'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, Json } from '@/types/database'

// ---------------------------------------------------------------------------
// The columns a signed-in user may read. Migration 049 grants exactly these to
// `authenticated`, so select('*') is refused: tokens are service-role only.
// ---------------------------------------------------------------------------

const CONNECTION_COLUMNS =
  'id, organization_id, brand_id, platform, token_expires_at, platform_user_id, platform_user_name, platform_page_id, platform_page_name, platform_page_url, scopes, connected_by, metadata, is_active, created_at, updated_at'

// ---------------------------------------------------------------------------
// Helper: strip HTML tags (content items store rich-text from Tiptap)
// ---------------------------------------------------------------------------

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, '')
}

// ---------------------------------------------------------------------------
// Helper: core publish logic (shared by publishNow and retryPublish)
// ---------------------------------------------------------------------------

async function executePublish(
  contentItemId: string,
  supabase: SupabaseClient<Database>,
  orgId: string,
): Promise<SocialPublishResult & { contentItemId: string }> {
  // a. Load the item from this org, refusing one that is not approved
  const { item: contentItem, task, brandId } = await requirePublishable(supabase, orgId, contentItemId)

  // c. Find social connection for brand + platform (service role to bypass RLS)
  const { data: connection, error: connError } = await supabaseAdmin
    .from('social_connections')
    .select('*')
    .eq('brand_id', brandId)
    .eq('platform', contentItem.platform)
    .eq('organization_id', orgId)
    .maybeSingle()

  // d. No connection found
  if (connError || !connection) {
    throw new TRPCError({
      code: 'NOT_FOUND',
      message: `No ${contentItem.platform} connection found for this brand. Please connect the account first.`,
    })
  }

  // e. Connection is inactive
  if (connection.is_active === false) {
    throw new TRPCError({
      code: 'PRECONDITION_FAILED',
      message: `The ${contentItem.platform} connection is inactive. Please reconnect the account.`,
    })
  }

  // f. Check token expiry
  let activeToken = connection.access_token
  let activePageToken = connection.page_access_token ?? null

  if (isTokenExpired(connection.token_expires_at)) {
    // g. Try to refresh
    const refreshed = await refreshConnectionToken(connection)

    // h. Refresh failed
    if (!refreshed) {
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message: `Failed to refresh ${contentItem.platform} token. Please reconnect the account.`,
      })
    }

    activeToken = refreshed.accessToken
    if (refreshed.pageAccessToken) {
      activePageToken = refreshed.pageAccessToken
    }
  }

  // i. Build publish request
  const plainText = stripHtml(contentItem.body ?? '')
  const publishRequest: SocialPublishRequest = {
    text: plainText,
    mediaUrls: contentItem.media_urls ?? undefined,
    hashtags: contentItem.hashtags ?? undefined,
    platform: contentItem.platform,
  }

  // Claim the task the way the cron does. Conditional on the status, so it
  // also re-checks approval at the last moment, and a double click or a cron
  // run at the same second cannot post twice.
  const { data: claimed } = await supabaseAdmin
    .from('tasks')
    .update({ status: 'publishing' })
    .eq('id', task.id)
    .in('status', [...PUBLISHABLE_STATUSES])
    .select('id')
  if (!claimed?.length) {
    throw new TRPCError({ code: 'CONFLICT', message: 'This post changed while publishing. Refresh and try again.' })
  }
  const releaseClaim = () =>
    supabaseAdmin.from('tasks').update({ status: task.status }).eq('id', task.id).eq('status', 'publishing')

  // j. Call the platform-specific publisher
  let result: SocialPublishResult

  try {
    const platform = contentItem.platform as string
    const metadata = (connection.metadata ?? {}) as Record<string, Json | undefined>

    switch (platform) {
      case 'facebook':
        result = await publishToFacebook(
          connection.platform_page_id as string,
          activePageToken ?? activeToken,
          publishRequest,
        )
        break

      case 'instagram':
        result = await publishToInstagram(
          metadata.instagram_business_account_id as string,
          activePageToken ?? activeToken,
          publishRequest,
        )
        break

      case 'twitter':
        result = await publishTweet(activeToken, publishRequest)
        break

      case 'linkedin':
        result = await publishToLinkedIn(
          connection.platform_page_id as string,
          activeToken,
          publishRequest,
        )
        break

      default:
        throw new Error(`Unsupported platform: ${platform}`)
    }
  } catch (publishErr) {
    // o. On failure: put the task back, log and re-throw
    await releaseClaim()
    await supabaseAdmin
      .from('publish_log')
      .insert({
        organization_id: orgId,
        content_item_id: contentItemId,
        platform: contentItem.platform,
        status: 'failed',
        error_message: publishErr instanceof Error ? publishErr.message : 'Unknown publish error',
        attempted_at: new Date().toISOString(),
      })

    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: `Failed to publish to ${contentItem.platform}: ${publishErr instanceof Error ? publishErr.message : 'Unknown error'}`,
    })
  }

  // Check if the platform publisher returned a failure result (non-throwing)
  if (!result.success) {
    await releaseClaim()
    await supabaseAdmin
      .from('publish_log')
      .insert({
        organization_id: orgId,
        content_item_id: contentItemId,
        platform: contentItem.platform,
        status: 'failed',
        error_message: result.error ?? 'Unknown publish error',
        attempted_at: new Date().toISOString(),
      })

    throw new TRPCError({
      code: 'INTERNAL_SERVER_ERROR',
      message: `Failed to publish to ${contentItem.platform}: ${result.error}`,
    })
  }

  // k. On success: record it. Service role, because the post is already public:
  // a caller whose role cannot write here must not leave it looking unposted.
  const existingMetadata = (contentItem.metadata ?? {}) as Record<string, Json | undefined>
  const { error: recordError } = await supabaseAdmin
    .from('content_items')
    .update({
      published_at: new Date().toISOString(),
      published_url: result.platformPostUrl ?? null,
      metadata: {
        ...existingMetadata,
        platform_post_id: result.platformPostId,
      },
    })
    .eq('id', contentItemId)
  if (recordError) {
    // Leave the task claimed: releasing it would invite a second, duplicate post.
    console.error('[social] Posted but not recorded:', contentItemId, result.platformPostId, recordError.message)
  } else {
    // l. The task is published once all of its items are
    const { data: siblings } = await supabaseAdmin
      .from('content_items')
      .select('id, published_at')
      .eq('task_id', contentItem.task_id)
    if (siblings?.every((item) => item.published_at !== null)) {
      await supabaseAdmin.from('tasks').update({ status: 'published' }).eq('id', task.id)
    } else {
      await releaseClaim()
    }
  }

  // m. Insert publish_log with success
  await supabaseAdmin
    .from('publish_log')
    .insert({
      organization_id: orgId,
      content_item_id: contentItemId,
      platform: contentItem.platform,
      status: 'success',
      platform_post_id: result.platformPostId ?? null,
      platform_post_url: result.platformPostUrl ?? null,
      attempted_at: new Date().toISOString(),
    })

  // n. Return the publish result
  return {
    ...result,
    contentItemId,
  }
}

/** Viewers can see the queue; posting for a client takes someone who works on content. */
function requireContentRole(role: string) {
  if ((ROLE_HIERARCHY[role as UserRole] ?? 0) < ROLE_HIERARCHY.creator) {
    throw new TRPCError({ code: 'FORBIDDEN', message: 'Your role cannot publish content.' })
  }
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

export const socialRouter = createTRPCRouter({
  // -------------------------------------------------------------------------
  // 1. getConnections — list social connections for a specific brand
  // -------------------------------------------------------------------------
  getConnections: orgProcedure
    .input(z.object({ brandId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from('social_connections')
        .select(CONNECTION_COLUMNS)
        .eq('brand_id', input.brandId)
        .eq('organization_id', ctx.orgId)

      if (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: `Failed to fetch social connections: ${error.message}`,
        })
      }

      return data ?? []
    }),

  // -------------------------------------------------------------------------
  // 2. getConnectionsByOrg — list all social connections for the organization
  // -------------------------------------------------------------------------
  getConnectionsByOrg: orgProcedure.query(async ({ ctx }) => {
    const { data, error } = await ctx.supabase
      .from('social_connections')
      .select(CONNECTION_COLUMNS)
      .eq('organization_id', ctx.orgId)

    if (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: `Failed to fetch social connections: ${error.message}`,
      })
    }

    const connections = data ?? []

    // Fetch brand names for each unique brand_id
    const brandIds = [...new Set(connections.map((c) => c.brand_id).filter(Boolean))]
    let brandMap: Record<string, string> = {}

    if (brandIds.length > 0) {
      const { data: brands } = await ctx.supabase
        .from('brands')
        .select('id, name')
        .in('id', brandIds)

      if (brands) {
        brandMap = Object.fromEntries(brands.map((b): [string, string] => [b.id, b.name]))
      }
    }

    return connections.map((conn) => ({
      ...conn,
      brand_name: brandMap[conn.brand_id] ?? null,
    }))
  }),

  // -------------------------------------------------------------------------
  // 3. disconnect — remove a social connection (admin only)
  // -------------------------------------------------------------------------
  disconnect: adminProcedure
    .input(z.object({ connectionId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      // Service role: 049 leaves signed-in users no write access to this table.
      const { error } = await supabaseAdmin
        .from('social_connections')
        .delete()
        .eq('id', input.connectionId)
        .eq('organization_id', ctx.orgId)

      if (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: `Failed to disconnect social account: ${error.message}`,
        })
      }

      return { success: true }
    }),

  // -------------------------------------------------------------------------
  // 4. publishNow — publish a content item to its target platform
  // -------------------------------------------------------------------------
  publishNow: orgProcedure
    .input(z.object({ contentItemId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      requireContentRole(ctx.userRole)
      return executePublish(input.contentItemId, ctx.supabase, ctx.orgId)
    }),

  // -------------------------------------------------------------------------
  // 5. getPublishLog — fetch publish history for a content item
  // -------------------------------------------------------------------------
  getPublishLog: orgProcedure
    .input(z.object({ contentItemId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from('publish_log')
        .select('*')
        .eq('content_item_id', input.contentItemId)
        .order('attempted_at', { ascending: false })

      if (error) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: `Failed to fetch publish log: ${error.message}`,
        })
      }

      return data ?? []
    }),

  // -------------------------------------------------------------------------
  // 6. retryPublish — retry a failed publish attempt
  // -------------------------------------------------------------------------
  retryPublish: orgProcedure
    .input(z.object({ publishLogId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      requireContentRole(ctx.userRole)
      // Fetch the publish log entry to get the content_item_id
      const { data: logEntry, error: logError } = await ctx.supabase
        .from('publish_log')
        .select('*')
        .eq('id', input.publishLogId)
        .single()

      if (logError || !logEntry) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Publish log entry not found',
        })
      }

      // Re-execute the publish logic
      const result = await executePublish(
        logEntry.content_item_id,
        ctx.supabase,
        ctx.orgId,
      )

      // Update the retry count on the original log entry
      const currentRetryCount = logEntry.retry_count ?? 0
      await supabaseAdmin
        .from('publish_log')
        .update({ retry_count: currentRetryCount + 1 })
        .eq('id', input.publishLogId)

      return result
    }),

  // -------------------------------------------------------------------------
  // 7. checkConnection — verify if a connection's token is still valid
  // -------------------------------------------------------------------------
  checkConnection: orgProcedure
    .input(z.object({ connectionId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data: connection, error } = await supabaseAdmin
        .from('social_connections')
        .select('*')
        .eq('id', input.connectionId)
        .eq('organization_id', ctx.orgId)
        .single()

      if (error || !connection) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Social connection not found',
        })
      }

      const tokenExpiresAt = connection.token_expires_at
      const expired = isTokenExpired(tokenExpiresAt)

      if (expired) {
        // Try to refresh the token
        const refreshed = await refreshConnectionToken(connection)

        if (!refreshed) {
          return {
            isValid: false,
            expiresAt: tokenExpiresAt ?? null,
          }
        }

        // Token was refreshed — compute new expiry
        const newExpiresAt = refreshed.expiresIn
          ? new Date(Date.now() + refreshed.expiresIn * 1000).toISOString()
          : null

        return {
          isValid: true,
          expiresAt: newExpiresAt,
        }
      }

      return {
        isValid: true,
        expiresAt: tokenExpiresAt ?? null,
      }
    }),
})
