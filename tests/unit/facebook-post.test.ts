/** What is actually sent to Facebook for a post, and the hashtag rules. */
import { afterEach, beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { publishToFacebook, publishToInstagram } from '@/lib/social/meta'
import { publishTweet } from '@/lib/social/twitter'
import { parseHashtags, withHashtags } from '@/lib/content/hashtags'

type Call = { path: string; body: Record<string, unknown> }
const realFetch = globalThis.fetch
let calls: Call[] = []
let failOn: ((c: Call) => string | null) = () => null

beforeEach(() => {
  calls = []
  failOn = () => null
  globalThis.fetch = async (input, init) => {
    const call = { path: new URL(String(input)).pathname.replace(/^\/v[\d.]+/, ''), body: JSON.parse(String(init?.body)) }
    calls.push(call)
    const error = failOn(call)
    if (error) return new Response(JSON.stringify({ error: { message: error } }), { status: 400 })
    const id = call.path.endsWith('/photos') ? `photo-${calls.length}` : 'PAGE_9'
    return new Response(JSON.stringify({ id }), { status: 200 })
  }
})
afterEach(() => { globalThis.fetch = realFetch })

const post = (extra: object = {}) =>
  publishToFacebook('PAGE', 'token', { platform: 'facebook', text: 'Sunset on the Nile', ...extra })
const img = (n: number) => `https://cdn.test/${n}.jpg`

test('several images become one post, in order, with the text and hashtags', async () => {
  const result = await post({ mediaUrls: [img(1), img(2), img(3)], hashtags: ['#Aswan', 'Nile'] })
  assert.deepEqual(result, { success: true, platformPostId: 'PAGE_9', platformPostUrl: 'https://facebook.com/PAGE_9' })
  assert.deepEqual(calls, [
    { path: '/PAGE/photos', body: { url: img(1), published: false } },
    { path: '/PAGE/photos', body: { url: img(2), published: false } },
    { path: '/PAGE/photos', body: { url: img(3), published: false } },
    {
      path: '/PAGE/feed',
      body: {
        message: 'Sunset on the Nile\n\n#Aswan #Nile',
        attached_media: [{ media_fbid: 'photo-1' }, { media_fbid: 'photo-2' }, { media_fbid: 'photo-3' }],
      },
    },
  ])
})

test('one image keeps its text', async () => {
  await post({ mediaUrls: [img(1)] })
  assert.deepEqual(calls.at(-1), {
    path: '/PAGE/feed', body: { message: 'Sunset on the Nile', attached_media: [{ media_fbid: 'photo-1' }] },
  })
})

test('text-only and link posts are a single call', async () => {
  await post({ mediaUrls: [], hashtags: ['#a'] })
  await post({ link: 'https://x.test' })
  assert.deepEqual(calls.map((c) => c.body), [
    { message: 'Sunset on the Nile\n\n#a' },
    { message: 'Sunset on the Nile', link: 'https://x.test' },
  ])
})

test('if any image is refused nothing is published, and the message says which', async () => {
  failOn = (c) => (c.body.url === img(2) ? 'Missing or invalid image file' : null)
  const result = await post({ mediaUrls: [img(1), img(2), img(3)] })
  assert.equal(result.success, false)
  assert.equal(result.error, 'Image 2 was refused: Missing or invalid image file')
  assert.ok(!calls.some((c) => c.path.endsWith('/feed')))
})

test('media a platform would drop is refused before anything is sent', async () => {
  const video = await post({ mediaUrls: [img(1), 'https://cdn.test/reel.MP4?x=1'] })
  assert.match(video.error!, /Videos cannot/)
  const ig = await publishToInstagram('IG', 't', { platform: 'instagram', text: 'x', mediaUrls: [img(1), img(2)] })
  assert.match(ig.error!, /Only one image/)
  const x = await publishTweet('t', { platform: 'twitter', text: 'x', mediaUrls: [img(1)] })
  assert.match(x.error!, /cannot be published to X/)
  assert.equal(calls.length, 0)
})

test('hashtags already in the copy are not repeated', () => {
  assert.equal(withHashtags('Come to #Aswan!', ['#aswan', '#Nile']), 'Come to #Aswan!\n\n#Nile')
  assert.equal(withHashtags('Come to #AswanDam', ['#Aswan']), 'Come to #AswanDam\n\n#Aswan')
  assert.equal(withHashtags('Plain', undefined), 'Plain')
  assert.equal(withHashtags('', ['a']), '#a')
})

test('typed hashtags are cleaned up, in any script', () => {
  assert.deepEqual(parseHashtags('  aswan, #Nile  ##felucca aswan! أسوان #مصر_اليوم , # '), [
    '#aswan', '#Nile', '#felucca', '#أسوان', '#مصر_اليوم',
  ])
  assert.deepEqual(parseHashtags(''), [])
})

test('a lost connection is retryable only if the post cannot have gone out', async () => {
  const lose = (path: string, code: string) => {
    globalThis.fetch = async (input) => {
      if (String(input).endsWith(path)) throw new TypeError('fetch failed', { cause: { code } })
      return new Response(JSON.stringify({ id: 'photo' }), { status: 200 })
    }
  }
  lose('/feed', 'ECONNRESET')
  const lost = await post()
  assert.equal(lost.errorCode, 'OUTCOME_UNKNOWN')
  assert.match(lost.error!, /may already be live/)
  lose('/feed', 'ENOTFOUND')
  assert.equal((await post()).errorCode, undefined)
  lose('/photos', 'ECONNRESET')
  const image = await post({ mediaUrls: [img(1)] })
  assert.equal(image.success, false)
  assert.equal(image.errorCode, undefined)
})
