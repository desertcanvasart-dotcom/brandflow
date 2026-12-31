# Notification System

Agency Beats has a multi-channel notification system: five delivery channels, a
shared `createNotification()` entry point, per-user channel preferences, quiet
hours, email digests, retention crons and delivery analytics.

This document describes what is in the code. Where a capability is built but not
yet reachable from the UI — and there are several — it says so rather than
implying it works end to end.

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Delivery Channels](#delivery-channels)
- [Event Types](#event-types)
- [Core Flow](#core-flow)
- [Notification Grouping](#notification-grouping)
- [Search & Filtering](#search--filtering)
- [Quiet Hours / Do Not Disturb](#quiet-hours--do-not-disturb)
- [Digest Mode](#digest-mode)
- [Auto-Archival & Retention](#auto-archival--retention)
- [In-Notification Actions](#in-notification-actions)
- [Analytics & Tracking](#analytics--tracking)
- [Database Schema](#database-schema)
- [tRPC API Reference](#trpc-api-reference)
- [Cron Jobs](#cron-jobs)
- [Environment Variables](#environment-variables)
- [File Map](#file-map)
- [UI Components](#ui-components)
- [Integration Setup Guides](#integration-setup-guides)
- [Migration](#migration)

---

## Architecture Overview

```
                         createNotification()
                                │
                    ┌───────────┴───────────┐
                    ▼                       ▼
             Check Prefs              Insert Row
             (5 channels +            (notifications)
              digest_frequency)             │
                    │                       ▼
                    │              Check Quiet Hours
                    │              (timezone-aware)
                    │                       │
                    │            ┌──────────┴─────────┐
                    │        No  │                    │ Yes
                    │            ▼                    ▼
                    └──▶ dispatchToChannels()   queueForLater()
                                 │              (notification_queue)
              ┌─────────┬────────┼───────┬──────┐
              ▼         ▼        ▼       ▼      ▼
           In-App    Email     Push   Slack  Webhook
              │         │        │       │      │
              ▼         ▼        ▼       ▼      ▼
          (already   Resend    VAPID   Block   HMAC
          inserted)   API     web-push  Kit   SHA-256
                                              + retry
              └─────────┴────────┴───────┴──────┘
                              │
                        trackEvent()
                     (notification_events)
```

The notification row is always inserted first (that *is* the in-app channel), and
only then are the remaining channels considered. `dispatchToChannels()` collects
the per-channel promises and settles them with `Promise.allSettled` without
awaiting the result, so one channel failing does not affect the others and none
of them block the caller.

Note the ordering consequence: if the recipient is inside their quiet-hours
window, `createNotification()` returns immediately after queueing, so the email
template is never built and `dispatchToChannels()` is never called for that
notification.

---

## Delivery Channels

| Channel | Description | Configuration |
|---------|-------------|---------------|
| **In-App** | The `notifications` row itself. The dashboard subscribes to Supabase Realtime `INSERT`s on `notifications` and invalidates the unread count and list; the header bell additionally refetches its count every 30 seconds. | Always attempted, per-event toggle |
| **Email** | Transactional email through Resend (`sendEmail`), from `EMAIL_FROM` or `Agency Beats <noreply@agencybeats.com>` | Per-event toggle, suppressed while digest mode is on |
| **Web Push** | VAPID Web Push via the `web-push` package and `public/sw.js` | Per-event toggle, requires a stored `push_subscriptions` row — see the caveat below |
| **Slack** | The org's single active `slack` integration, posted as Block Kit to an incoming webhook | Admin configures the webhook URL under Settings → Apps |
| **Webhook** | Every active `webhook` integration for the org, HTTP POST with an HMAC-SHA256 signature | Admin configures URL + secret + event filter under Settings → Webhooks |

**Web Push caveat.** The server side is complete (`push.ts`, `sw.js`,
`subscribePush`/`unsubscribePush`, the `push_subscriptions` table) and
`src/hooks/use-push-subscription.ts` implements permission prompt, service-worker
registration and subscription storage. **Nothing in the app imports that hook**,
so no UI registers the service worker or creates a subscription. Until a
component mounts `usePushSubscription()`, `sendPushNotification()` finds no rows
and returns without sending. The push toggle in the preferences grid saves a
preference that currently has nothing to act on.

### Channel Preference Matrix

Settings → Notifications → Preferences renders a grid of eight event types by
five channels, each cell an independent switch, plus one digest-frequency
selector. When no `notification_preferences` row exists for an event type, every
channel defaults to enabled.

---

## Event Types

`NotificationType` (`src/types/enums.ts`) declares **fifteen** values, and
`NOTIFICATION_TYPE_LABELS` (`src/lib/constants.ts`) labels all fifteen. Three
separate UI surfaces — the preferences grid, the Notifications page filter
popover and the webhook event picker — each hard-code the **same eight**. So
"eight event types" describes the UI, not the system.

| Type | Label | Emitted by | In the 8-type UI lists |
|------|-------|------------|------------------------|
| `task_assigned` | Task Assigned | `task.create`, `task.update` (`src/trpc/routers/task.ts`) | yes |
| `task_status_changed` | Status Changed | `task.update` | yes |
| `comment_added` | New Comment | `comment.create` (`src/trpc/routers/comment.ts`) | yes |
| `due_date_approaching` | Due Date Approaching | `/api/cron/due-reminders` | yes |
| `content_scheduled` | Content Scheduled | `content` router | yes |
| `content_published` | Content Published | `content` router | yes |
| `content_batch_created` | New Content Batch | agent API batch route (`src/lib/agent-api/content.ts`), to every active manager and admin | yes |
| `meeting_starting` | Meeting Starting | **nothing** | yes |
| `meeting_ended` | Meeting Ended | `src/lib/meetings/post-meeting.ts` | no |
| `meeting_summary_ready` | Meeting Summary Ready | **nothing** | no |
| `chat_mention` | Chat Mention | `src/trpc/routers/chat.ts` (channel + thread mentions) | no |
| `dm_received` | Direct Message | `src/trpc/routers/chat.ts` | no |
| `thread_reply` | Thread Reply | `src/trpc/routers/chat.ts` | no |
| `social_published` | Published to Social | **nothing** | no |
| `social_publish_failed` | Social Publish Failed | **nothing** | no |

Two consequences worth knowing:

- `meeting_starting` is togglable and filterable but never fires. `meeting_ended`,
  `chat_mention`, `dm_received` and `thread_reply` do fire but cannot be toggled
  or filtered from the UI, so they always use the all-channels default.
- Scheduled posts are published by the app itself every minute
  (`src/lib/social/publisher.ts`); `/api/cron/publish-scheduled` is a backup. A
  failed post is retried after 5 and 15 minutes. `social_publish_failed` is sent
  once, when it gives up, to the assignee, reviewer, managers and admins.

`/api/cron/due-reminders` also bypasses `createNotification()` entirely: it
inserts the row directly and sends the email itself, consulting only the `in_app`
and `email` preference columns. Push, Slack, webhook, quiet hours and digest mode
therefore do not apply to due-date reminders.

---

## Core Flow

### Creating a Notification

```typescript
import { createNotification } from '@/lib/notifications/create'

await createNotification({
  supabase,                         // SupabaseClient<Database>
  orgId: 'org_uuid',                // Organization ID
  recipientUserId: 'user_uuid',     // Who receives it
  actorId: 'actor_uuid',            // Who triggered it
  type: 'task_assigned',            // NotificationType
  title: 'New task assigned',       // Short title
  body: 'Design homepage mockup',   // Optional detail text
  link: '/projects/abc/tasks/xyz',  // Optional in-app link
  metadata: {                       // Optional key-value data
    taskTitle: 'Design homepage mockup',
    projectName: 'Website Redesign',
    actorName: 'Jane Doe',
  },
  groupKey: 'comment:task_xyz',     // Optional grouping key
  actionType: 'approve_task',       // Optional in-notification action
  actionPayload: { task_id: 'xyz' },// Params for the action
})
```

`groupKey`, `actionType` and `actionPayload` are accepted by the function but no
current caller passes any of them — see [Notification Grouping](#notification-grouping)
and [In-Notification Actions](#in-notification-actions).

### Bulk Notifications

```typescript
import { createNotifications } from '@/lib/notifications/create'

await createNotifications({
  ...params,
  recipientUserIds: ['user1', 'user2', 'user3'],
})
```

Recipient IDs are de-duplicated, then each one goes through `createNotification`
via `Promise.allSettled`. Self-notifications (actor === recipient) return early
and are never written.

### Channel Dispatch Pipeline

1. **Preference check** — read `in_app, email, push, slack, webhook,
   digest_frequency` from `notification_preferences` for this user, org and event
   type. A missing row means all five channels are on and `digest_frequency` is
   `'none'`.
2. **Digest check** — if `digest_frequency !== 'none'`, force `email` off; the
   digest cron will cover it.
3. **Insert row** — always insert into `notifications`.
4. **Quiet-hours check** — if the recipient is inside their window, queue every
   enabled non-in-app channel in `notification_queue` and return.
5. **Build email** — if email is still enabled, pick a template by event type
   (`task_assigned`, `comment_added`, `content_scheduled`, `content_published`,
   `chat_mention`, `dm_received`, `thread_reply` have real templates; everything
   else falls back to `<p>{body}</p>`).
6. **Dispatch** — `dispatchToChannels()` fires the enabled channels concurrently.
7. **Track** — each channel records a `delivered` or `failed` row in
   `notification_events`.

---

## Notification Grouping

`notifications.group_key` exists, is indexed, and `list` collapses on it when
called with `grouped: true` — which the Notifications page does for the All and
Unread tabs.

**No caller currently sets `group_key`**, so in practice nothing groups: every row
comes back with `groupCount: 1`. The mechanism, if a caller starts populating it:

| Suggested pattern | Example |
|-------------------|---------|
| `comment:{task_id}` | `comment:abc-123` |
| `status:{task_id}` | `status:abc-123` |
| `assignment:{task_id}` | `assignment:abc-123` |

- Grouping happens in `groupNotifications()` **after** the page has been fetched,
  so a group only ever collapses rows that landed in the same page of results.
- The newest row in a group is kept as the representative and carries
  `groupCount`.
- The count renders as a small badge with a chevron next to the title. The
  chevron toggles local `expanded` state that nothing reads yet — there is no
  expanded detail view behind it.

---

## Search & Filtering

The `search` procedure accepts:

| Parameter | Type | Description |
|-----------|------|-------------|
| `query` | `string?` | Case-insensitive substring match on `title` or `body` |
| `types` | `string[]?` | Filter by notification type(s) |
| `dateFrom` | `string?` | ISO lower bound on `created_at` |
| `dateTo` | `string?` | ISO upper bound on `created_at` |
| `isRead` | `boolean?` | Filter by read/unread |
| `isArchived` | `boolean?` | Archived vs active, defaults to `false` |
| `cursor` | `string?` | `created_at` of the last row seen |
| `limit` | `number?` | 1–50, defaults to 20 |

Implementation detail that matters: the query uses
`or(title.ilike.%q%,body.ilike.%q%)`. Migration 013 does create a GIN index over
`to_tsvector('english', title || ' ' || COALESCE(body, ''))`, but `ilike` cannot
use it, so that index is currently unused. Switching to `textSearch` would be
required to benefit from it.

Results are always ordered `created_at DESC` and paginate by requesting
`limit + 1` rows and returning the last row's `created_at` as `nextCursor`.

---

## Quiet Hours / Do Not Disturb

Settings → Notifications → Quiet Hours lets a user configure:

- **Start/End time** — hour-granularity dropdowns; overnight ranges such as
  22:00 → 08:00 are handled
- **Timezone** — a list of thirteen common zones plus UTC
- **Active days** — Mon–Sun toggles
- **Enabled** — on/off without discarding the configuration

### How It Works

1. `createNotification()` calls `checkQuietHours(orgId, userId)`.
2. Current time is converted to the stored timezone and compared, in minutes,
   against the start/end window (same-day and overnight ranges are handled
   separately).
3. Inside the window, every enabled channel except `in_app` is written to
   `notification_queue` with `deliver_after` set to the end of the window.
4. The in-app row is already inserted, so in-app is never deferred.
5. `/api/cron/process-queue` drains the queue every 15 minutes.

**`active_days` is not enforced.** The column exists (migration 020) and the UI
writes it, but `checkQuietHours()` never reads it — quiet hours currently apply
every day of the week.

### Queue Processing

```
{ notification_id, channels: ['email', 'push', 'slack'], deliver_after: '2026-01-15T08:00:00Z' }
```

`/api/cron/process-queue` selects up to 100 rows where `is_processed = false` and
`deliver_after <= now()`, replays each listed channel, then stamps
`is_processed` and `processed_at`. Deferred email is sent as a plain
`<p>{body}</p>` message rather than the event's designed template — the template
is only built on the immediate path.

---

## Digest Mode

Instead of individual emails, a user can opt into a periodic digest:

| Frequency | When sent | Content |
|-----------|-----------|---------|
| `none` | n/a | Individual emails sent immediately |
| `daily` | 08:00 UTC daily | Notifications from the past 24 hours |
| `weekly` | 08:00 UTC on Mondays | Notifications from the past 7 days |

`digest_frequency` is stored per event-type row, but the settings UI treats it as
a single global choice: changing the selector writes the same value to all eight
event types it knows about.

### Digest Email Structure

- Dark header bar with the "Agency Beats" wordmark
- "*N* notifications since your last digest"
- One section per notification type, sorted by count descending
- Up to five items per section, then "...and *X* more"
- Each item links to `NEXT_PUBLIC_APP_URL` + the notification's link
- "View All Notifications" button pointing at `/notifications`
- Footer pointing at Settings

### How It Works

1. `digest_frequency !== 'none'` suppresses immediate email in `createNotification()`.
2. `/api/cron/digest` collects every preference row with a `daily` or `weekly`
   frequency and de-duplicates to one entry per user+org.
3. Weekly subscribers are skipped unless the UTC day is Monday.
4. `compileDigest()` fetches that user's **non-archived** notifications created
   since the cutoff — read and unread alike — and groups them by type.
5. `buildDigestEmailHtml()` renders the message and it goes out through Resend.

Nothing marks the digested notifications afterwards; `compileDigest()` returns
the collected IDs but the cron does not use them.

---

## Auto-Archival & Retention

`/api/cron/archive`, run daily at 03:00 UTC:

| Rule | Action |
|------|--------|
| **Auto-archive** | Any notification with `is_archived = false` and `created_at` older than 30 days is archived and stamped `archived_at` |
| **Hard delete** | Any archived notification with `archived_at` older than 90 days is deleted |
| **Queue cleanup** | Queue rows with `is_processed = true` and `processed_at` older than 7 days are deleted |

The endpoint returns `{ archived, deleted }` counts. It runs with the service
role across all organizations.

### Manual Archive

- **Archive** — sets `is_archived` and `archived_at`; the row moves to the
  Archived tab
- **Unarchive** — clears both and returns the row to the main list

The Notifications page has three tabs: **All**, **Unread** (with the unread-count
badge) and **Archived**.

---

## In-Notification Actions

The plumbing is complete: `action_type`, `action_payload` and `action_taken`
columns, an `executeAction` mutation, `executeNotificationAction()`, and buttons
in `notification-item.tsx`. **No caller sets `actionType` today**, so no
notification currently renders action buttons.

| `action_type` | Buttons rendered | Effect |
|---------------|------------------|--------|
| `approve_task` | **Approve** and **Reject** | Approve sets the task to `approved`; Reject sets it to `in_progress` |
| `mark_complete` | **Mark Complete** | Sets the task to `done` |
| `acknowledge` | **Acknowledge** | Marks the notification read only |

`reject_task` is a valid action type but is only reachable as the second button
of an `approve_task` notification; there is no `reject_task`-only rendering.

### How It Works

1. A caller passes `actionType` and `actionPayload` (`{ task_id }` for the three
   task actions).
2. Buttons render while `action_type` is set and `action_taken` is false.
3. Clicking calls the `executeAction` mutation.
4. `executeNotificationAction()` re-fetches the notification scoped to the
   calling user, refuses if `action_taken` is already true, performs the task
   update with the service-role client, then sets `action_taken` and `is_read`.
5. With `action_taken` true the buttons stop rendering.

---

## Analytics & Tracking

Every channel delivery attempt writes to `notification_events`.

### Event Values

| Event | Written by |
|-------|------------|
| `delivered` | Successful send on in-app, email, push, Slack or webhook |
| `failed` | Failed send, with an error or status code in `metadata` |
| `opened` | Only via `GET /api/notifications/track?event=opened` |
| `clicked` | Push clicks from the service worker; anything hitting the track endpoint with `event=clicked` |

### Tracking Mechanisms

- **In-App** — `trackEvent` on dispatch
- **Email** — `delivered`/`failed` recorded around the Resend call. The tracking
  endpoint supports an open pixel and a click redirect, but **no email template
  in the repo embeds either**, so email opens and clicks are never recorded in
  practice.
- **Web Push** — `public/sw.js` POSTs `clicked` on `notificationclick`
- **Slack** — the incoming-webhook HTTP status
- **Webhook** — HTTP status plus the attempt number in `metadata`

### Analytics API

`notification.analytics` is an `adminProcedure` taking `{ dateFrom, dateTo }`. It
reads `notification_events` through the caller's Supabase client, so the org
scoping comes from the table's RLS policy rather than from a filter in the query.

```typescript
{
  totalSent: number,      // delivered + failed
  byChannel: Record<string, { delivered, failed, clicked, opened }>,
  deliveryRate: number,   // delivered / (delivered + failed), rounded percent
  clickRate: number,      // clicked / delivered, rounded percent
  dailyTrend: Array<{ date: string, [channel: string]: number }>,
}
```

There is no admin UI for this query yet.

### Tracking Endpoint

`GET/POST /api/notifications/track` (allow-listed in `src/middleware.ts`, so it
is reachable unauthenticated).

| Method | Use case | Parameters |
|--------|----------|------------|
| `GET` | Email open pixel, or click redirect | `?id=<notification_uuid>&event=opened`, or `?id=<uuid>&event=clicked&redirect=<url-encoded>` |
| `POST` | Any client-side event | `{ notificationId, event, channel }` — all three required |

`GET` always records against the `email` channel. Without `event=clicked` and a
`redirect`, it returns a 1×1 transparent GIF with no-store headers.

---

## Database Schema

The base `notifications` and `notification_preferences` tables come from
migration `008_automation.sql`. Migration `013_notifications_v2.sql` adds the
multi-channel machinery; `020_settings_improvements.sql` adds `active_days` and
webhook delivery logging.

### Modified Tables

**`notifications`** — columns added in 013:
| Column | Type | Default | Description |
|--------|------|---------|-------------|
| `group_key` | `TEXT` | `NULL` | Groups related notifications |
| `is_archived` | `BOOLEAN NOT NULL` | `FALSE` | Archive status |
| `archived_at` | `TIMESTAMPTZ` | `NULL` | When archived |
| `action_type` | `TEXT` | `NULL` | In-notification action |
| `action_payload` | `JSONB` | `NULL` | Parameters for the action |
| `action_taken` | `BOOLEAN NOT NULL` | `FALSE` | Whether the action ran |

`notifications` is in the `supabase_realtime` publication (008), which is what
makes the in-app channel live.

**`notification_preferences`** — columns added in 013:
| Column | Type | Default | Description |
|--------|------|---------|-------------|
| `push` | `BOOLEAN NOT NULL` | `TRUE` | Web Push toggle |
| `slack` | `BOOLEAN NOT NULL` | `TRUE` | Slack toggle |
| `webhook` | `BOOLEAN NOT NULL` | `TRUE` | Webhook toggle |
| `digest_frequency` | `TEXT NOT NULL` | `'none'` | `none`, `daily` or `weekly` |

Unique on `(organization_id, user_id, event_type)`, which is the conflict target
`updatePreference` upserts against.

### New Tables

**`push_subscriptions`**
| Column | Type | Description |
|--------|------|-------------|
| `id` | `UUID` | Primary key |
| `organization_id` | `UUID` | FK to organizations |
| `user_id` | `UUID` | FK to auth.users |
| `endpoint` | `TEXT` | Push endpoint URL |
| `p256dh` | `TEXT` | Public key |
| `auth` | `TEXT` | Auth secret |
| `user_agent` | `TEXT` | Browser user agent |
| `created_at` | `TIMESTAMPTZ` | Creation timestamp |

Unique on `(user_id, endpoint)`. RLS: users may `SELECT`, `INSERT` and `DELETE`
their own rows. There is no `UPDATE` policy.

**`notification_quiet_hours`**
| Column | Type | Description |
|--------|------|-------------|
| `id` | `UUID` | Primary key |
| `organization_id` | `UUID` | FK to organizations |
| `user_id` | `UUID` | FK to auth.users |
| `is_enabled` | `BOOLEAN` | Defaults to `FALSE` |
| `start_time` | `TIME` | Defaults to `22:00` |
| `end_time` | `TIME` | Defaults to `08:00` |
| `timezone` | `TEXT` | Defaults to `UTC` |
| `active_days` | `TEXT[]` | Added in 020; defaults to Mon–Fri; **not read by `checkQuietHours()`** |

Unique on `(organization_id, user_id)`. RLS: users may `SELECT`, `INSERT` and
`UPDATE` their own row.

**`organization_integrations`** — Slack and webhook configs
| Column | Type | Description |
|--------|------|-------------|
| `id` | `UUID` | Primary key |
| `organization_id` | `UUID` | FK to organizations |
| `type` | `TEXT` | `slack` or `webhook` |
| `name` | `TEXT` | Display name |
| `config` | `JSONB` | Channel-specific config |
| `is_active` | `BOOLEAN` | Active toggle |
| `created_by` | `UUID` | FK to auth.users |

Unique on `(organization_id, type, name)`. RLS: any org member can select; only
admins can insert, update or delete.

**Config shapes:**

Slack:
```json
{ "webhook_url": "https://hooks.slack.com/services/..." }
```

Webhook:
```json
{
  "url": "https://api.example.com/webhooks/agencybeats",
  "secret": "hex-encoded-32-byte-secret",
  "events": ["task_assigned", "comment_added"]
}
```

`sendSlackNotification()` reads the single active `slack` row per org;
`sendWebhookNotification()` iterates every active `webhook` row. An empty or
absent `events` array means all events.

**`notification_events`** — delivery analytics
| Column | Type | Description |
|--------|------|-------------|
| `id` | `UUID` | Primary key |
| `notification_id` | `UUID` | FK to notifications, cascade delete |
| `channel` | `TEXT` | Channel name |
| `event` | `TEXT` | `delivered`, `failed`, `opened` or `clicked` |
| `metadata` | `JSONB` | Error, status code, attempt number |
| `created_at` | `TIMESTAMPTZ` | Event timestamp |

RLS: org members can select events belonging to their org's notifications; the
insert policy is unrestricted (`WITH CHECK (TRUE)`), which is what lets the
unauthenticated track endpoint write.

**`notification_queue`** — deferred delivery for quiet hours
| Column | Type | Description |
|--------|------|-------------|
| `id` | `UUID` | Primary key |
| `organization_id` | `UUID` | FK to organizations |
| `user_id` | `UUID` | FK to auth.users |
| `notification_id` | `UUID` | FK to notifications |
| `channels` | `TEXT[]` | Channels to deliver |
| `deliver_after` | `TIMESTAMPTZ` | Earliest delivery time |
| `is_processed` | `BOOLEAN` | Processing status |
| `processed_at` | `TIMESTAMPTZ` | When processed |

RLS is a single `FOR ALL USING (TRUE)` policy — the table is only touched by the
service role.

**`webhook_delivery_logs`** (migration 020) — per-attempt log of webhook
deliveries: `event_type`, `payload`, `status_code`, `response_time_ms`,
`response_body`, `error_message`, `attempt_number`. Only
`settings.testWebhook` writes to it today; `sendWebhookNotification()` records
its outcome in `notification_events`, not here.

### Indexes (migration 013)

| Index | Table | Purpose |
|-------|-------|---------|
| `idx_notifications_group_key` | notifications | Group lookups (partial, non-null keys) |
| `idx_notifications_archived` | notifications | `(user_id, is_archived)` for tab queries |
| `idx_notifications_search` | notifications | GIN full-text — created, currently unused |
| `idx_push_subs_user` | push_subscriptions | Subscription lookup by user |
| `idx_org_integrations_org` | organization_integrations | Org integration list |
| `idx_org_integrations_type` | organization_integrations | `(organization_id, type)` |
| `idx_notification_events_notif` | notification_events | Per-notification events |
| `idx_notification_events_channel` | notification_events | `(channel, event)` analytics |
| `idx_notification_events_created` | notification_events | Time-series queries |
| `idx_notification_queue_pending` | notification_queue | Partial on `deliver_after WHERE is_processed = FALSE` |
| `idx_notification_queue_user` | notification_queue | Queue rows by user |

---

## tRPC API Reference

All endpoints live under `trpc.notification.*` (`src/trpc/routers/notification.ts`).

### Queries

| Endpoint | Auth | Input | Description |
|----------|------|-------|-------------|
| `list` | org | `{ limit?, cursor?, unreadOnly?, isArchived?, grouped? }` (all optional) | Paginated list for the current user, newest first |
| `search` | org | `{ query?, types?, dateFrom?, dateTo?, isRead?, isArchived?, cursor?, limit? }` | Filtered list with `ilike` text matching |
| `unreadCount` | org | none | Unread, non-archived count |
| `getPreferences` | org | none | All preference rows for the user in this org |
| `getQuietHours` | org | none | The user's row, or a default object when none exists |
| `getIntegrations` | org | none | The org's Slack and webhook integrations |
| `analytics` | admin | `{ dateFrom, dateTo }` | Delivery aggregations |

### Mutations

| Endpoint | Auth | Input | Description |
|----------|------|-------|-------------|
| `markAsRead` | org | `{ id }` | Mark one notification read |
| `markAllAsRead` | org | none | Mark all unread rows read |
| `delete` | org | `{ id }` | Delete a notification |
| `archive` | org | `{ id }` | Archive a notification |
| `unarchive` | org | `{ id }` | Restore from archive |
| `executeAction` | org | `{ notificationId, actionType }` | Run an in-notification action |
| `updatePreference` | org | `{ eventType, inApp, email, push, slack, webhook, digestFrequency? }` | Upsert one event type's channel row |
| `subscribePush` | org | `{ endpoint, p256dh, auth, userAgent? }` | Store a Web Push subscription |
| `unsubscribePush` | org | `{ endpoint }` | Remove a subscription |
| `updateQuietHours` | org | `{ isEnabled, startTime, endTime, timezone, activeDays? }` | Upsert quiet hours |
| `upsertIntegration` | admin | `{ id?, type, name, config, isActive? }` | Create or update a Slack/webhook integration; creation writes an `integration_connected` activity entry |
| `deleteIntegration` | admin | `{ id }` | Delete an integration; writes `integration_disconnected` |
| `testSlack` | admin | `{ webhookUrl }` | Post a test Block Kit message |
| `generateWebhookSecret` | admin | none | Return a random 32-byte hex secret (does not persist it) |

Webhook *testing* lives on a different router: `trpc.settings.testWebhook`
(`{ integrationId, url }`, admin) posts an unsigned `{ event: 'test' }` payload
and records the attempt in `webhook_delivery_logs`, which
`trpc.settings.getWebhookDeliveryLogs` reads back.

---

## Cron Jobs

Every `/api/cron/*` route is a `GET` that requires
`Authorization: Bearer <CRON_SECRET>` and returns 401 otherwise.

They are driven by GitHub Actions — `.github/workflows/cron.yml`. Because GitHub
applies `schedule` at the workflow level rather than per job, the workflow
declares four cron expressions and each job is gated on which one fired.
`workflow_dispatch` exposes the same four groups as a manual dropdown.

| Group | Schedule | Notification endpoints in the group |
|-------|----------|-------------------------------------|
| `frequent` | `*/15 * * * *` | `/api/cron/process-queue` (also runs `publish-scheduled` and `email-sync`) |
| `daily` | `0 8 * * *` | `/api/cron/digest`, `/api/cron/due-reminders` (also `recurring-invoices`) |
| `maintenance` | `0 3 * * *` | `/api/cron/archive` (also `email-watch`) |

| Endpoint | Runs | Purpose |
|----------|------|---------|
| `/api/cron/process-queue` | every 15 min | Delivers up to 100 queued items whose `deliver_after` has passed |
| `/api/cron/digest` | 08:00 UTC daily | Compiles and sends daily digests, plus weekly digests on Mondays |
| `/api/cron/due-reminders` | 08:00 UTC daily | In-app + email reminder for each assigned, unfinished task due tomorrow (UTC) |
| `/api/cron/archive` | 03:00 UTC daily | Archives >30d, deletes archived >90d, prunes processed queue rows >7d |

Setup: add a repository secret `CRON_SECRET` matching the deployment's
`CRON_SECRET`, and optionally a repository variable `APP_URL` to override the
default `https://agencybeats.com`. Note that GitHub pauses scheduled workflows in
a public repo after 60 days without repository activity.

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | For Web Push | VAPID public key. Absent, `sendPushNotification()` returns immediately and the client hook reports push unsupported. |
| `VAPID_PRIVATE_KEY` | For Web Push | VAPID private key |
| `VAPID_CONTACT_EMAIL` | Optional | Contact address for VAPID; falls back to `support@agencybeats.com` |
| `CRON_SECRET` | For crons | Bearer token every `/api/cron/*` route checks |
| `RESEND_API_KEY` | For email | Resend API key |
| `EMAIL_FROM` | Optional | Sender identity; falls back to `Agency Beats <noreply@agencybeats.com>` |
| `NEXT_PUBLIC_APP_URL` | Yes | Base URL used in digest links and Slack buttons; falls back to `http://localhost:3000` |

### Generating VAPID Keys

```bash
npx web-push generate-vapid-keys
```

---

## File Map

### Core Library (`src/lib/notifications/`)

| File | Purpose |
|------|---------|
| `create.ts` | `createNotification()` / `createNotifications()` — the entry point, plus per-type email template selection |
| `channels.ts` | `dispatchToChannels()` — fans out to the five channels |
| `push.ts` | `sendPushNotification()` — lazy-loads `web-push`, sends to every stored subscription, deletes on 404/410 |
| `slack.ts` | `sendSlackNotification()` and `testSlackWebhook()` — Block Kit over incoming webhooks |
| `webhook.ts` | `sendWebhookNotification()` — HMAC-signed POST with retry |
| `quiet-hours.ts` | `checkQuietHours()` / `queueForLater()` |
| `digest.ts` | `compileDigest()` / `buildDigestEmailHtml()` |
| `analytics.ts` | `trackEvent()` — inserts into `notification_events`, swallowing errors |
| `actions.ts` | `executeNotificationAction()` |

### API Routes

| File | Purpose |
|------|---------|
| `src/app/api/cron/process-queue/route.ts` | Queue processor |
| `src/app/api/cron/digest/route.ts` | Digest email cron |
| `src/app/api/cron/archive/route.ts` | Auto-archive and retention |
| `src/app/api/cron/due-reminders/route.ts` | Due-date reminders (direct insert + email) |
| `src/app/api/notifications/track/route.ts` | Open pixel, click redirect and client event POST |

### UI

| File | Purpose |
|------|---------|
| `src/app/(dashboard)/notifications/page.tsx` | Notifications page — search, type filter, tabs, load-more |
| `src/components/notifications/notification-item.tsx` | One row: icon, group badge, action buttons, archive/restore, delete |
| `src/components/notifications/notification-bell.tsx` | Header bell — unread badge, latest 10, mark-all-read |
| `src/components/settings/notification-preferences.tsx` | 7 × 5 toggle grid plus the digest selector |
| `src/components/settings/quiet-hours.tsx` | Enable, start/end, timezone, active-day toggles |
| `src/components/settings/slack-integration.tsx` | Slack webhook card, rendered inside Apps & Integrations |
| `src/components/settings/apps-integrations.tsx` | Hosts the Figma connect button and the Slack card |
| `src/components/settings/webhook-integration.tsx` | URL, secret, event checkboxes, test button, delivery log |
| `src/components/settings/webhook-delivery-log.tsx` | Recent delivery attempts for one integration |

### Client Hooks

| File | Purpose |
|------|---------|
| `src/hooks/use-push-subscription.ts` | Web Push subscribe/unsubscribe — **not imported anywhere yet** |
| `src/hooks/use-realtime.ts` | `useRealtimeInvalidation()`; the `notifications` INSERT handler drives the in-app channel. Mounted by `src/components/layout/dashboard-shell.tsx`. |

### Other

| File | Purpose |
|------|---------|
| `public/sw.js` | Service worker: renders push notifications, POSTs click tracking, focuses or opens the target URL |
| `src/trpc/routers/notification.ts` | All notification tRPC endpoints |
| `src/lib/constants.ts` | `NOTIFICATION_TYPE_LABELS`, `NOTIFICATION_CHANNEL_LABELS`, `DIGEST_FREQUENCY_LABELS`, `QUEUE_PIPELINE_COLUMNS` |
| `supabase/migrations/008_automation.sql` | Base `notifications` and `notification_preferences` tables |
| `supabase/migrations/013_notifications_v2.sql` | Multi-channel schema |
| `supabase/migrations/020_settings_improvements.sql` | `active_days`, `webhook_delivery_logs` |

---

## UI Components

### Settings

`/settings` is a two-column layout: a grouped sidebar on the left, one panel on
the right. Selecting a panel writes `?section=` to the URL, so panels are
linkable. The notification-related entries:

| Sidebar group | Item | Panel | Visibility |
|---------------|------|-------|------------|
| Integrations | Apps | Figma connect + **Slack Integration** | admin |
| Integrations | Webhooks | Webhook Integration + delivery log | admin |
| Notifications | Preferences | Notification Preferences grid | everyone |
| Notifications | Quiet Hours | Quiet Hours card | everyone |

Slack does **not** have its own sidebar entry — it is a card inside the Apps
panel.

### Notifications Page

`/notifications` renders:

- **Header** with the unread count and a "Mark all as read" button that appears
  only when the count is above zero
- **Search box**, debounced 300 ms
- **Filter popover** with checkboxes for the eight UI event types and a "Clear
  filters" button
- **Three tabs**: All | Unread (with a red badge) | Archived
- **The list.** With no search text and no type filters it uses `list`
  (grouped, except on the Archived tab); as soon as either is set it switches to
  `search`.
- Rows show icon, title, body, relative time, a group-count badge when
  applicable, and — on hover — archive/restore and delete buttons. Clicking a row
  marks it read and navigates to its `link`.
- **"Load more"** button at the end; there is no infinite scroll.

### Header Bell

The bell shows a badge capped at "99+", lists the ten most recent notifications
in a popover, and offers "Mark all as read". Rows in the popover can be clicked
and marked read but not archived or deleted.

---

## Integration Setup Guides

### Web Push

1. Generate keys: `npx web-push generate-vapid-keys`
2. Set `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and optionally
   `VAPID_CONTACT_EMAIL`
3. Mount `usePushSubscription()` somewhere in the UI. **This step is not done
   yet** — the hook exists but nothing imports it, so the service worker is never
   registered and no `push_subscriptions` rows are created. Steps 1 and 2 alone
   will not produce push notifications.

Once a subscription does exist, `sendPushNotification()` posts to every endpoint
stored for the user and deletes any that answer 404 or 410.

### Slack

1. Create an [incoming webhook](https://api.slack.com/messaging/webhooks) in your
   Slack workspace
2. Go to Settings → Apps (admin only) and find the Slack Integration card
3. Paste the webhook URL and save
4. Use the test button to post a confirmation message
5. The Active switch disables delivery without deleting the config

Messages are Block Kit: a section with a per-type emoji and bold title, a context
block with the body, a context block with the type label, and — when the
notification has a link — a "View in Agency Beats" button. Only eight types have
an emoji mapping; everything else falls back to `:bell:`.

### Custom Webhooks

1. Go to Settings → Webhooks (admin only)
2. Enter the endpoint URL
3. Generate a signing secret (saving requires one)
4. Tick the event types to subscribe to — leaving them all unticked means all
   events
5. Save. The integration is stored under the fixed name "Custom Webhook".
6. Use the test button to send a sample payload; results appear in the delivery
   log below the form.

**Payload format:**

```json
{
  "event": "task_assigned",
  "data": {
    "id": "notification-uuid",
    "type": "task_assigned",
    "title": "New task assigned",
    "body": "Design homepage mockup",
    "link": "/projects/abc/tasks/xyz",
    "metadata": { "taskTitle": "Design homepage mockup" },
    "created_at": "2026-01-15T10:30:00Z"
  },
  "timestamp": "2026-01-15T10:30:01Z"
}
```

**Signature verification (Node.js):**

```javascript
const crypto = require('crypto')

function verifySignature(body, signature, secret) {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex')
  return signature === `sha256=${expected}`
}

// In your endpoint handler:
const signature = req.headers['x-agencybeats-signature']
const isValid = verifySignature(req.body, signature, YOUR_SECRET)
```

**Headers on every delivery:**

| Header | Value |
|--------|-------|
| `Content-Type` | `application/json` |
| `X-AgencyBeats-Signature` | `sha256=<hmac-hex>` |
| `X-AgencyBeats-Delivery` | Notification UUID |
| `User-Agent` | `AgencyBeats-Webhook/1.0` |

**Retry policy:** up to 3 attempts with a 10-second timeout each, backing off 2s
then 4s. Retries only cover thrown errors — network failures and timeouts. A
response that arrives with a non-2xx status is recorded as `failed` and is *not*
retried.

The payload sent by the test button is different: it is `{ event: 'test', ... }`
and carries no signature headers, so an endpoint that rejects unsigned requests
will fail the test while working fine for real deliveries.

---

## Migration

The schema is applied by the normal migration path:

```bash
supabase db push
# or, for one file:
psql $SUPABASE_DB_URL -f supabase/migrations/013_notifications_v2.sql
```

`web-push` is already a dependency in `package.json`; no extra install step is
needed.
