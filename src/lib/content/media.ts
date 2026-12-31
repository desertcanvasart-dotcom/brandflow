/** What can be attached to a post. JPEG, PNG and GIF up to 10 MB are Facebook's limits for Page photos. */
export const POST_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif'] as const
export const POST_IMAGE_MAX_BYTES = 10 * 1024 * 1024
export const POST_IMAGES_MAX = 10

export function isVideoUrl(url: string): boolean {
  return /\.(mp4|mov|m4v|webm|avi)(\?|#|$)/i.test(url)
}
