# Agent API

A small REST API that lets an external agent (a Claude session, a scheduled
task, any script) read a brand's context and propose content for it. Proposed
posts land in the **Publishing Queue → In Review**, on the brand's
*Ongoing content* project. People keep every approval, scheduling and
publishing step: **the agent proposes; people dispose.** No route approves,
schedules, publishes or touches social connections.

Base URL: `https://agencybeats.com/api/agent/v1`

## Authentication

Create a key in **Settings → API Keys → Generate Key**, choose its scopes, and
copy it. It is shown once. Send it on every request:

```
Authorization: Bearer ab_live_<64 hex characters>
```

The key decides the organization. No request can name or switch
organizations; a brand or content id from another organization is answered
exactly like one that does not exist (`404`).

| Scope | Allows |
|---|---|
| `brand:read` | `GET /brands`, and (with `kb:read`) `GET /brands/:id/context` |
| `kb:read` | knowledge-base passages inside `/context` |
| `content:read` | `GET /brands/:id/content` |
| `content:write` | `POST /brands/:id/content/batch`, `PATCH /content/:id` |

For the weekly content agent, create a key with **`content:write`,
`content:read`, `brand:read` and `kb:read`**.

A key stops working when it is revoked, or when the admin who created it is
removed from the organization (new content is attributed to that admin).
Keys created before scopes existed have none and are refused; make a new one.

### Rate limit

120 requests per minute per key. Over the limit you get `429` with a
`Retry-After` header in seconds. The counter is per server instance, so treat
120/min as the budget, not a guarantee of more.

### Errors

Every error is JSON: `{ "error": "message" }`, plus `details` for validation
failures (the zod issue tree).

| Status | Meaning |
|---|---|
| `400` | Body or query failed validation; see `details` |
| `401` | Missing, malformed, unknown or revoked key, or its creator left the org |
| `403` | Key lacks a required scope, or has no scopes |
| `404` | Brand or content item not found in the key's organization |
| `409` | Item is no longer in review; agents cannot edit it |
| `429` | Rate limit; wait `Retry-After` seconds |
| `500` | Server error; for a batch, nothing was saved |

All examples assume:

```bash
export AB_KEY="ab_live_…"
export AB="https://agencybeats.com/api/agent/v1"
```

---

## `GET /brands`

Scope: `brand:read`. The organization's active brands.

```bash
curl -s "$AB/brands" -H "Authorization: Bearer $AB_KEY"
```

```json
{
  "brands": [
    {
      "id": "6f1c…",
      "name": "Sawa Tours",
      "slug": "sawa-tours",
      "description": "…",
      "websiteUrl": "https://…",
      "platforms": ["instagram", "facebook"],
      "colors": [ … ],
      "fonts": [ … ],
      "guidelines": { … },
      "socialConnections": [
        { "platform": "instagram", "active": true, "pageName": "sawatours" }
      ]
    }
  ]
}
```

`socialConnections` says which platforms are connected for publishing. It
never includes tokens.

## `GET /brands/:id/context?q=`

Scopes: `brand:read` and `kb:read`. The same context the app's own AI agents
get, as one string: brand profile, relevant knowledge-base passages (this
brand's and agency-wide knowledge, never another client's), recent content
and feedback, and the brand strategy (pillars, personas, tone, objectives).

`q` (required, up to 2000 characters) is what you are about to write. It
steers which knowledge-base passages are retrieved.

```bash
curl -s -G "$AB/brands/$BRAND_ID/context" \
  -H "Authorization: Bearer $AB_KEY" \
  --data-urlencode "q=Week of 1 Dec: Nile cruise season, Instagram and Facebook"
```

```json
{
  "brandId": "6f1c…",
  "query": "Week of 1 Dec: …",
  "context": "--- BRAND PROFILE ---\nBrand: Sawa Tours\n…\n\n--- RELEVANT KNOWLEDGE BASE ---\n[1] (document) …"
}
```

## `GET /brands/:id/content?from=&to=&status=`

Scope: `content:read`. The brand's content items, newest first, at most 500
(`truncated: true` if there were more).

| Query | Format | |
|---|---|---|
| `from`, `to` | `YYYY-MM-DD`, inclusive, UTC | Filters on the item's `date`: the first of published, scheduled, due, created |
| `status` | comma-separated task statuses | `backlog`, `todo`, `in_progress`, `in_review`, `client_review`, `approved`, `scheduled`, `published`, `blocked`, `done` |

```bash
curl -s -G "$AB/brands/$BRAND_ID/content" \
  -H "Authorization: Bearer $AB_KEY" \
  --data-urlencode "from=2026-11-01" --data-urlencode "to=2026-11-30" \
  --data-urlencode "status=published,scheduled"
```

```json
{
  "brandId": "6f1c…",
  "truncated": false,
  "items": [
    {
      "id": "c0a8…",
      "taskId": "9b2e…",
      "title": "Sunset felucca reel",
      "status": "published",
      "platform": "instagram",
      "body": "…",
      "hashtags": ["#Aswan", "#Nile"],
      "date": "2026-11-22T16:00:00+00:00",
      "dueDate": "2026-11-22",
      "scheduledAt": "2026-11-22T16:00:00+00:00",
      "publishedAt": "2026-11-22T16:00:04+00:00",
      "publishedUrl": "https://www.instagram.com/p/…",
      "metadata": { "source": "agent", "batchLabel": "Week 47", … }
    }
  ]
}
```

## `POST /brands/:id/content/batch`

Scope: `content:write`. Proposes up to **40** posts in one call. Each item
becomes a task with status **In Review** on the brand's *Ongoing content*
project (created on first use), due on `proposedDate`, with its content item.
The batch is **all or nothing**: on any failure nothing is saved.

### Body

| Field | Type | Rules |
|---|---|---|
| `batchLabel` | string | required, 1–120 chars, e.g. `"Sawa — week of 1 Dec"` |
| `items` | array | required, 1–40 |
| `items[].platform` | string | `instagram`, `facebook`, `twitter`, `linkedin`, `tiktok`, `youtube`, `blog`, `newsletter`, `other` |
| `items[].title` | string | required, 1–200; the task title on the board |
| `items[].body` | string | required, 1–10,000; the post copy |
| `items[].hashtags` | string[] | optional, up to 30 |
| `items[].proposedDate` | string | required, `YYYY-MM-DD`; becomes the task due date. Scheduling stays with people |
| `items[].mediaBrief` | string | required, 1–5,000; what the photo, video or graphic should be |
| `items[].shotList` | string[] | optional, up to 30 shots |
| `items[].notes` | string | optional, up to 5,000; anything else for the reviewer |

```bash
curl -s -X POST "$AB/brands/$BRAND_ID/content/batch" \
  -H "Authorization: Bearer $AB_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "batchLabel": "Sawa — week of 1 Dec",
    "items": [
      {
        "platform": "instagram",
        "title": "Felucca at golden hour",
        "body": "The Nile slows down at sunset. So should you. …",
        "hashtags": ["#Aswan", "#Felucca", "#Nile"],
        "proposedDate": "2026-12-01",
        "mediaBrief": "15-second vertical reel, felucca crossing at golden hour, no faces.",
        "shotList": ["Wide: sail against the sun", "Close: hand on the tiller", "Drone: wake on the water"],
        "notes": "Pairs with Thursday's carousel on felucca etiquette."
      }
    ]
  }'
```

`201 Created`:

```json
{
  "batchLabel": "Sawa — week of 1 Dec",
  "brandId": "6f1c…",
  "brandName": "Sawa Tours",
  "projectId": "a41d…",
  "items": [
    { "index": 0, "taskId": "9b2e…", "contentItemId": "c0a8…" }
  ]
}
```

`index` is the item's position in the request. Each content item stores
`metadata = { batchLabel, mediaBrief, shotList, notes, source: "agent", agentKeyId }`.

After a batch is saved, every active **manager and admin** in the
organization gets a **New content batch** notification ("`<n>` items for
`<Brand>` are waiting in In Review") linking to the Queue filtered to that
brand. Each person receives it on the channels they chose in **Settings →
Notifications** (in-app, push, Slack, email, or their digest), where it can
also be turned off. A notification failure never fails the batch.

## `PATCH /content/:id`

Scope: `content:write`. Edits an item **only while its task is `in_review` or
`client_review`**. Once a person approves it, or moves it further, the answer
is `409`. Each change records the previous version in the item's history,
attributed to the key's creator with a note naming the key.

| Field | Type | |
|---|---|---|
| `body` | string | 1–10,000 |
| `hashtags` | string[] | replaces the list |
| `metadata` | object | only `mediaBrief`, `shotList`, `notes`; merged into existing metadata. `source`, `agentKeyId` and `batchLabel` cannot be changed |
| `changeNote` | string | optional, up to 500; shown in version history |

At least one of `body`, `hashtags` or `metadata` is required. Unknown fields
are refused.

```bash
curl -s -X PATCH "$AB/content/$CONTENT_ID" \
  -H "Authorization: Bearer $AB_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "body": "The Nile slows down at sunset. So should you. (revised)",
    "metadata": { "shotList": ["Wide: sail against the sun", "Close: rope and knot"] },
    "changeNote": "Shorter opening, swapped one shot"
  }'
```

```json
{
  "id": "c0a8…",
  "taskId": "9b2e…",
  "status": "in_review",
  "body": "The Nile slows down at sunset. So should you. (revised)",
  "hashtags": ["#Aswan", "#Felucca", "#Nile"],
  "metadata": { "batchLabel": "Sawa — week of 1 Dec", "mediaBrief": "…", "shotList": [ … ], "notes": "…", "source": "agent", "agentKeyId": "…" },
  "updatedAt": "2026-11-29T10:12:00+00:00"
}
```

---

## A weekly run, end to end

1. `GET /brands` and pick the brand.
2. `GET /brands/:id/content?from=<4 weeks ago>&status=published,scheduled,approved,in_review` to see what was recently posted or is already queued, so topics don't repeat.
3. `GET /brands/:id/context?q=<the week's theme>` for tone, pillars, personas and knowledge.
4. `POST /brands/:id/content/batch` with the week's posts. Managers and admins are notified.
5. Owners review in **Queue → In Review**, then approve, schedule and publish as usual.
6. On feedback, `PATCH /content/:id` while the item is still in review.

## For maintainers

### Tests

- `npm run test:unit` — `resolveAgentKey` with fakes for the key store,
  membership, rate limiter and clock: valid, revoked, unknown, malformed
  headers (no database lookup), no scopes, missing scope, creator removed,
  rate limited. Runs in CI's app job.
- `npm run test:agent-api` — the cross-tenant check
  (`tests/integration/agent-api-cross-tenant.test.ts`). Builds two orgs with
  keys, then calls the real route handlers with org A's key and org B's ids:
  `/brands` lists only A's brands; content, context, batch and PATCH on B's
  ids answer 404; org B's rows are byte-identical before and after; an org id
  smuggled into a batch body is ignored. Needs a local Supabase stack
  (`NEXT_PUBLIC_SUPABASE_URL`, local only, and `SUPABASE_SERVICE_ROLE_KEY`)
  and runs in CI's `agent-api` job. It is not a `tests/sql` check because the
  agent routes bypass RLS on the service role: their tenant boundary is the
  application code this test exercises.


- Routes live in `src/app/api/agent/v1/`, logic in `src/lib/agent-api/`, key
  checking in `src/lib/agent-auth.ts`. Middleware lets `/api/agent/` through
  without a session, so **every route must be wrapped in `withAgentKey`**.
- Handlers run on the service role. Every query filters on `key.orgId`; that
  filter is the tenant boundary.
- The agent API never schedules, publishes, approves or touches social
  connections. Keep it that way.
