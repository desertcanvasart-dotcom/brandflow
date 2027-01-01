import type { Database } from '@/types/database'

type ContentPlatform = Database['public']['Enums']['content_platform']

/**
 * The platforms this app can post to. Anything else (a blog, TikTok, a
 * newsletter) can still be planned and dated here, but a person posts it and
 * marks it as published.
 */
export const AUTO_PUBLISH_PLATFORMS = [
  'facebook', 'instagram', 'twitter', 'linkedin',
] as const satisfies readonly ContentPlatform[]

export function isAutoPublished(platform: ContentPlatform): boolean {
  return (AUTO_PUBLISH_PLATFORMS as readonly ContentPlatform[]).includes(platform)
}
