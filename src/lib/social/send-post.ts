import { publishToFacebook, publishToInstagram } from '@/lib/social/meta'
import { publishTweet } from '@/lib/social/twitter'
import { publishToLinkedIn } from '@/lib/social/linkedin'
import { toPlainText } from '@/lib/content/plain-text'
import type { SocialPublishResult } from '@/lib/social/types'
import type { Database, Json } from '@/types/database'

type ContentItemRow = Database['public']['Tables']['content_items']['Row']
type ConnectionRow = Database['public']['Tables']['social_connections']['Row']

/**
 * Send one post to its platform. The only place that maps a content item and
 * its connection to a publisher, so Publish Now and the scheduled job cannot
 * drift apart. Refresh the tokens on `connection` before calling.
 *
 * A result with an errorCode is a post that can never succeed as it stands.
 */
export async function sendPost(item: ContentItemRow, connection: ConnectionRow): Promise<SocialPublishResult> {
  const request = {
    text: toPlainText(item.body),
    mediaUrls: item.media_urls ?? undefined,
    hashtags: item.hashtags ?? undefined,
    platform: item.platform,
  }
  const pageToken = connection.page_access_token ?? connection.access_token
  const metadata = (connection.metadata ?? {}) as Record<string, Json | undefined>

  switch (item.platform) {
    case 'facebook':
      return publishToFacebook(connection.platform_page_id as string, pageToken, request)
    case 'instagram':
      return publishToInstagram(metadata.instagram_business_account_id as string, pageToken, request)
    case 'twitter':
      return publishTweet(connection.access_token, request)
    case 'linkedin':
      return publishToLinkedIn(connection.platform_page_id as string, connection.access_token, request)
    default:
      return {
        success: false,
        error: `Posts for "${item.platform}" cannot be published from here. Choose a connected platform.`,
        errorCode: 'PLATFORM_UNSUPPORTED',
      }
  }
}
