import { withHashtags } from '@/lib/content/hashtags'
import { isVideoUrl } from '@/lib/content/media'
import type { SocialPublishRequest, SocialPublishResult, SocialPage } from '@/lib/social/types'

// Meta retires each version after about two years and then silently serves the
// next oldest one, so an old number here means untested behaviour, not an error.
const META_GRAPH_VERSION = 'v26.0'
const META_GRAPH_BASE = `https://graph.facebook.com/${META_GRAPH_VERSION}`
const META_OAUTH_BASE = `https://www.facebook.com/${META_GRAPH_VERSION}/dialog/oauth`

// ---------------------------------------------------------------------------
// Types – Meta Graph API response shapes
// ---------------------------------------------------------------------------

interface MetaTokenResponse {
  access_token: string
  token_type: string
  /** Absent when the token does not expire. */
  expires_in?: number
}

interface MetaPageResponse {
  id: string
  name: string
  access_token: string
  picture?: { data?: { url?: string } }
}

interface MetaPagesResponse {
  data: MetaPageResponse[]
  paging?: { cursors?: { after?: string }; next?: string }
}

interface MetaInstagramBusinessAccount {
  id: string
  name?: string
  username?: string
  profile_picture_url?: string
}

interface MetaIGLookupResponse {
  instagram_business_account?: MetaInstagramBusinessAccount
}

interface MetaPostResponse {
  id: string
  post_id?: string
}

interface MetaMediaContainerResponse {
  id: string
}

interface MetaMediaPublishResponse {
  id: string
}

// ---------------------------------------------------------------------------
// Generic helpers
// ---------------------------------------------------------------------------

async function metaGet<T>(path: string, accessToken: string): Promise<T> {
  // Token in the header only: a URL ends up in logs.
  const res = await fetch(`${META_GRAPH_BASE}${path}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  })

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: { message: res.statusText } }))
    throw new Error(
      error.error?.message ?? `Meta API error: ${res.status}`,
    )
  }

  return res.json() as Promise<T>
}

/** Errors raised before a request leaves, so the platform cannot have acted on it. */
const NEVER_SENT = new Set(['ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'UND_ERR_CONNECT_TIMEOUT'])
const POST_TIMEOUT_MS = 60_000

/** Contact was lost after sending: the post may or may not be live. */
class OutcomeUnknownError extends Error {}

async function metaPost<T>(path: string, body: Record<string, unknown>, accessToken: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${META_GRAPH_BASE}${path}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(POST_TIMEOUT_MS),
    })
  } catch (error) {
    const code = (error as { cause?: { code?: string } }).cause?.code
    if (code && NEVER_SENT.has(code)) throw error
    throw new OutcomeUnknownError('No answer from Facebook')
  }

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: { message: res.statusText } }))
    throw new Error(
      error.error?.message ?? `Meta API error: ${res.status}`,
    )
  }

  return res.json() as Promise<T>
}

// ---------------------------------------------------------------------------
// OAuth helpers
// ---------------------------------------------------------------------------

const PAGE_SCOPES = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts']
const INSTAGRAM_SCOPES = ['instagram_basic', 'instagram_content_publish']

/**
 * Instagram needs its own use case and App Review on the Meta app. Asking for
 * a scope the app does not have makes Facebook reject the whole login, so it
 * stays off until META_INSTAGRAM_ENABLED=true.
 */
export function instagramEnabled(): boolean {
  return process.env.META_INSTAGRAM_ENABLED === 'true'
}

export function metaScopes(): string[] {
  return instagramEnabled() ? [...PAGE_SCOPES, ...INSTAGRAM_SCOPES] : [...PAGE_SCOPES]
}

/**
 * Build the Facebook OAuth authorization URL.
 *
 * `state` is an opaque random value that Facebook returns unchanged; the
 * callback compares it with the cookie. The brand travels in that cookie.
 */
export function getMetaAuthUrl(state: string, redirectUri: string): string {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    redirect_uri: redirectUri,
    scope: metaScopes().join(','),
    state,
    response_type: 'code',
  })

  return `${META_OAUTH_BASE}?${params.toString()}`
}

export async function getMetaUser(userAccessToken: string): Promise<{ id: string; name: string }> {
  return metaGet('/me?fields=id,name', userAccessToken)
}

/** Permissions we asked for that the person switched off in Facebook's dialog. */
export async function getMissingMetaScopes(userAccessToken: string): Promise<string[]> {
  const res = await metaGet<{ data: { permission: string; status: string }[] }>(
    '/me/permissions',
    userAccessToken,
  )
  const granted = new Set(res.data.filter((p) => p.status === 'granted').map((p) => p.permission))
  return metaScopes().filter((scope) => !granted.has(scope))
}

// ---------------------------------------------------------------------------
// Token exchange
// ---------------------------------------------------------------------------

/**
 * Exchange an authorization code for a short-lived user access token.
 *
 * This is the second step of the OAuth flow — after the user authorizes
 * the app and Facebook redirects back with a `code`, call this to get
 * a usable access token.
 *
 * @param code        - Authorization code from the OAuth callback
 * @param redirectUri - Must match the redirect_uri used in the auth URL
 * @returns Short-lived token (typically valid for ~1-2 hours)
 */
export async function exchangeMetaCode(
  code: string,
  redirectUri: string,
): Promise<MetaTokenResponse> {
  const params = new URLSearchParams({
    client_id: process.env.META_APP_ID!,
    client_secret: process.env.META_APP_SECRET!,
    redirect_uri: redirectUri,
    code,
  })

  const res = await fetch(
    `${META_GRAPH_BASE}/oauth/access_token?${params.toString()}`,
    { method: 'GET' },
  )

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: { message: res.statusText } }))
    throw new Error(
      error.error?.message ?? `Meta token exchange failed: ${res.status}`,
    )
  }

  return res.json() as Promise<MetaTokenResponse>
}

/**
 * Upgrade a short-lived token to a long-lived token (~60 days).
 *
 * Should be called immediately after `exchangeMetaCode` to get a
 * durable token suitable for server-side storage and background
 * publishing.
 *
 * @param shortLivedToken - The short-lived token from exchangeMetaCode
 * @returns Long-lived token (valid for ~60 days)
 */
export async function exchangeForLongLivedToken(
  shortLivedToken: string,
): Promise<MetaTokenResponse> {
  const params = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: process.env.META_APP_ID!,
    client_secret: process.env.META_APP_SECRET!,
    fb_exchange_token: shortLivedToken,
  })

  const res = await fetch(
    `${META_GRAPH_BASE}/oauth/access_token?${params.toString()}`,
    { method: 'GET' },
  )

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: { message: res.statusText } }))
    throw new Error(
      error.error?.message ?? `Meta long-lived token exchange failed: ${res.status}`,
    )
  }

  return res.json() as Promise<MetaTokenResponse>
}

/**
 * Refresh a long-lived token before it expires.
 *
 * Meta uses the same fb_exchange_token endpoint to refresh long-lived
 * tokens. The token must still be valid (not fully expired) — if it
 * has already expired the user must re-authorize via the OAuth flow.
 *
 * @param token - The current long-lived token (must not be expired)
 * @returns New long-lived token with a refreshed expiry (~60 days)
 * @throws Error if the token is fully expired and cannot be refreshed
 */
export async function refreshLongLivedToken(
  token: string,
): Promise<MetaTokenResponse> {
  return exchangeForLongLivedToken(token)
}

// ---------------------------------------------------------------------------
// Pages & Instagram discovery
// ---------------------------------------------------------------------------

/**
 * List all Facebook Pages the authenticated user manages.
 *
 * Each page in the response includes its own page-level access token
 * which is used for publishing and reading page insights.
 *
 * @param userAccessToken - A valid user access token with pages_show_list scope
 * @returns Array of pages the user administers
 */
export async function getPages(
  userAccessToken: string,
): Promise<SocialPage[]> {
  const all: MetaPageResponse[] = []
  let after: string | undefined
  // Agencies can manage hundreds of Pages; the cap only stops a runaway loop.
  for (let i = 0; i < 20; i++) {
    const res = await metaGet<MetaPagesResponse>(
      `/me/accounts?fields=id,name,access_token,picture&limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`,
      userAccessToken,
    )
    all.push(...res.data)
    after = res.paging?.next ? res.paging.cursors?.after : undefined
    if (!after) break
  }

  return all.map((page) => ({
    id: page.id,
    name: page.name,
    accessToken: page.access_token,
    avatarUrl: page.picture?.data?.url ?? undefined,
  }))
}

/**
 * Discover the Instagram Business Account linked to a Facebook Page.
 *
 * Instagram publishing via the Graph API requires a business or creator
 * account that is connected to a Facebook Page. Returns `null` if no
 * Instagram account is linked.
 *
 * @param pageId           - The Facebook Page ID
 * @param pageAccessToken  - The page-level access token
 * @returns Instagram business account info, or null if not linked
 */
export async function getInstagramAccount(
  pageId: string,
  pageAccessToken: string,
): Promise<{
  id: string
  name: string | null
  username: string | null
  profilePictureUrl: string | null
} | null> {
  const res = await metaGet<MetaIGLookupResponse>(
    `/${pageId}?fields=instagram_business_account{id,name,username,profile_picture_url}`,
    pageAccessToken,
  )

  if (!res.instagram_business_account) {
    return null
  }

  const ig = res.instagram_business_account
  return {
    id: ig.id,
    name: ig.name ?? null,
    username: ig.username ?? null,
    profilePictureUrl: ig.profile_picture_url ?? null,
  }
}

// ---------------------------------------------------------------------------
// Publishing – Facebook
// ---------------------------------------------------------------------------

/**
 * Publish a post to a Facebook Page: text, a link, or any number of images.
 *
 * Images follow Meta's documented multi-photo flow even when there is only
 * one: upload each unpublished, then create a single feed post that attaches
 * them. Posting straight to /photos carries the text in `message`, which Meta
 * has deprecated there. If anything fails before the feed call, nothing is
 * public, and Facebook deletes the unused uploads after about 24 hours.
 */
export async function publishToFacebook(
  pageId: string,
  pageAccessToken: string,
  request: SocialPublishRequest,
): Promise<SocialPublishResult> {
  try {
    const mediaUrls = request.mediaUrls ?? []
    if (mediaUrls.some(isVideoUrl)) {
      return {
        success: false,
        error: 'Videos cannot be published to Facebook from here yet. Remove the video and try again.',
        errorCode: 'VIDEO_UNSUPPORTED',
      }
    }

    // In turn, not in parallel: attachment order is the order shown.
    const photoIds: string[] = []
    for (const [i, url] of mediaUrls.entries()) {
      try {
        const photo = await metaPost<{ id: string }>(`/${pageId}/photos`, { url, published: false }, pageAccessToken)
        photoIds.push(photo.id)
      } catch (error) {
        throw new Error(`Image ${i + 1} was refused: ${error instanceof Error ? error.message : 'unknown error'}`)
      }
    }

    const message = withHashtags(request.text, request.hashtags)
    const result = await metaPost<MetaPostResponse>(
      `/${pageId}/feed`,
      {
        ...(message ? { message } : {}),
        // Facebook does not combine a link preview with attached photos.
        ...(photoIds.length > 0
          ? { attached_media: photoIds.map((id) => ({ media_fbid: id })) }
          : request.link
            ? { link: request.link }
            : {}),
      },
      pageAccessToken,
    )

    const postId = result.post_id ?? result.id
    return {
      success: true,
      platformPostId: postId,
      platformPostUrl: `https://facebook.com/${postId}`,
    }
  } catch (error) {
    // Only the final request creates the post. Image uploads are wrapped above
    // and stay retryable, because they publish nothing.
    if (error instanceof OutcomeUnknownError) {
      return {
        success: false,
        error: 'Facebook did not answer, so the post may already be live. Check the Page before publishing it again.',
        errorCode: 'OUTCOME_UNKNOWN',
      }
    }
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error publishing to Facebook',
    }
  }
}

// ---------------------------------------------------------------------------
// Publishing – Instagram
// ---------------------------------------------------------------------------

/**
 * Publish a post to Instagram via the two-step container flow.
 *
 * Instagram publishing requires:
 * 1. **Create a media container** with the image URL and caption.
 * 2. **Publish the container** to make it visible on the profile.
 *
 * **Note:** Instagram does NOT support text-only posts — at least one
 * image is required. If no media is provided this function returns an
 * error result immediately.
 *
 * @param igUserId         - The Instagram Business Account ID
 * @param pageAccessToken  - The page-level access token (used for IG API too)
 * @param request          - The content to publish (must include at least one mediaUrl)
 * @returns Result with the platform post ID and URL on success
 */
export async function publishToInstagram(
  igUserId: string,
  pageAccessToken: string,
  request: SocialPublishRequest,
): Promise<SocialPublishResult> {
  try {
    // Instagram requires at least one image
    if (!request.mediaUrls || request.mediaUrls.length === 0) {
      return {
        success: false,
        error: 'Instagram requires at least one image — text-only posts are not supported',
        errorCode: 'MEDIA_REQUIRED',
      }
    }

    if (request.mediaUrls.length > 1) {
      return {
        success: false,
        error: 'Only one image can be published to Instagram from here yet. Remove the others and try again.',
        errorCode: 'MULTIPLE_MEDIA_UNSUPPORTED',
      }
    }

    // Build caption from text + hashtags
    const hashtagString = request.hashtags && request.hashtags.length > 0
      ? '\n\n' + request.hashtags.map((tag) => (tag.startsWith('#') ? tag : `#${tag}`)).join(' ')
      : ''
    const caption = `${request.text}${hashtagString}`

    // Step 1: Create media container
    const container = await metaPost<MetaMediaContainerResponse>(
      `/${igUserId}/media`,
      {
        image_url: request.mediaUrls[0],
        caption,
      },
      pageAccessToken,
    )

    // Step 2: Publish the container
    const published = await metaPost<MetaMediaPublishResponse>(
      `/${igUserId}/media_publish`,
      {
        creation_id: container.id,
      },
      pageAccessToken,
    )

    return {
      success: true,
      platformPostId: published.id,
      platformPostUrl: `https://instagram.com/p/${published.id}`,
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error publishing to Instagram',
    }
  }
}
