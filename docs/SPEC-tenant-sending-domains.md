# Spec — per-tenant sending domains

**Status:** proposed, not built.
Written 2026-07-31, against `8388c3a`.

Lets an agency send Agency Beats mail from its own domain — `invites@acme.com`
rather than `noreply@agencybeats.com` — once that agency has proved it controls
the domain.

---

## 1. Where things stand

`sendEmail()` has no `from` parameter. Every send uses one module constant:

```ts
export const FROM_EMAIL =
  process.env.EMAIL_FROM ?? 'Agency Beats <noreply@agencybeats.com>'
```

Ten call sites, all inheriting it. The invite path at
`src/trpc/routers/member.ts:159` is representative: it already personalises the
*body* with `organizationName`, so the mail reads "Acme Agency invited you…"
while the From line says Agency Beats. Tenant-aware content, platform envelope.

Verifying a tenant's domain in Resend does nothing on its own. Resend only
checks that the `from` you pass belongs to a verified domain — it never selects
a sender. The gap is entirely on our side.

## 2. Goals

- An agency with a verified domain sends tenant-facing mail from it.
- An agency without one keeps working exactly as today. No silent stoppage.
- Domain verification is self-service; no operator involvement per tenant.
- A domain that breaks later (records deleted) degrades to the fallback rather
  than failing sends.

### Non-goals

- Inbound mail for tenant domains. This is sending only.
- Tenant-specific templates or branding beyond the From address.
- Per-tenant Resend accounts or API keys.

## 3. Which mail becomes tenant-branded

This is a security decision, not only a branding one. Sending platform
authentication from a tenant-controlled domain is phishing-shaped: it trains
users to trust an agency's domain for credentials the agency does not own.

**Tenant-branded** — the agency is the sender in the reader's mind:

| Call site | Mail |
|---|---|
| `trpc/routers/member.ts:159` | team invitations |
| `lib/invoices/deliver.ts:72` | client invoices |
| `lib/notifications/channels.ts:46` | notification emails |
| `app/api/cron/digest/route.ts:69` | digests |
| `app/api/cron/process-queue/route.ts:46` | queued (quiet-hours) notifications |
| `trpc/routers/calendar.ts:270` | meeting invitations |
| `lib/meetings/post-meeting.ts:231` | post-meeting summaries |

**Stays on `agencybeats.com`** — the platform is the sender:

| Call site | Mail | Why |
|---|---|---|
| `trpc/routers/auth.ts:160` | password reset | platform credential flow |
| `app/api/contact/route.ts` | marketing contact form | not tenant scoped |
| `app/api/newsletter/route.ts` | newsletter signup | not tenant scoped |

Org context is already in scope at every tenant-branded site except
`deliverInvoice()`, which takes `invoiceId` and needs `orgId` threaded through
its signature.

## 4. Data model

New migration, `037_tenant_sending_domains.sql`.

```sql
CREATE TABLE organization_sending_domains (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id  UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  domain           TEXT NOT NULL,
  from_local_part  TEXT NOT NULL DEFAULT 'noreply',
  from_display_name TEXT,
  resend_domain_id TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending',
  dns_records      JSONB NOT NULL DEFAULT '[]',
  last_checked_at  TIMESTAMPTZ,
  verified_at      TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_org_sending_domain_one_per_org
  ON organization_sending_domains(organization_id);
CREATE UNIQUE INDEX idx_org_sending_domain_unique
  ON organization_sending_domains(lower(domain));
```

`status` mirrors Resend's own vocabulary: `pending`, `verified`, `failed`,
`temporary_failure`. Store what the provider says rather than inventing a
parallel state machine that can disagree with it.

One domain per org to start — the unique index enforces it. Multiple domains is
a later change, and a unique index is easier to drop than to add once duplicate
rows exist.

`dns_records` caches the records Resend returns at creation, so the setup screen
can display them without re-fetching, and the tenant can come back to a
half-finished setup days later.

**RLS**, following `002_rls_policies.sql`:

```sql
CREATE POLICY "Members can view their org sending domain"
  ON organization_sending_domains FOR SELECT
  USING (organization_id = public.org_id());

CREATE POLICY "Admins can manage their org sending domain"
  ON organization_sending_domains FOR ALL
  USING (organization_id = public.org_id() AND public.has_role('admin'));
```

`resend_domain_id` is an external identifier, not a secret, but the row is still
admin-scoped for writes — adding a sending domain is an identity change.

## 5. Resend integration

Wrap the domains API in `src/lib/email/domains.ts`. Confirm the exact shapes
against Resend's current docs before implementing; sketch:

- `POST /domains` `{ name, region: 'eu-west-1' }` → `{ id, status, records[] }`.
  Match the region to the existing account (`eu-west-1`) so tenant mail follows
  the same path as platform mail.
- `GET /domains/{id}` → current `status`. Used for polling.
- `POST /domains/{id}/verify` → asks Resend to re-check DNS.
- `DELETE /domains/{id}` → on tenant removal. Must run, or abandoned domains
  consume the account's plan quota invisibly.

### Verification lifecycle

1. Admin submits a domain. We `POST /domains`, store the row `pending` with the
   returned records.
2. UI shows the records. Tenant adds them in their own DNS.
3. Tenant clicks "Check now" → `POST /verify`, then `GET` the status and store it.
4. A daily cron re-checks every non-`verified` row, and re-checks `verified`
   rows too — a tenant can delete records after the fact, and we want to notice
   before Resend starts rejecting sends. Throttle it: the account's rate limit
   is 10 req/s, and each row costs a `GET` (plus a `POST /verify` where the
   status is stale), so the sweep must be paced rather than fanned out. See §9.

Do not poll aggressively on a timer while the tenant watches. DNS propagation is
minutes to hours; a manual "Check now" plus a daily sweep is honest about that,
and cheap.

## 6. Code changes

### `sendEmail()`

Add an optional `from`:

```ts
export type SendEmailParams = {
  to: string
  subject: string
  /** Overrides FROM_EMAIL. Must belong to a domain verified in Resend. */
  from?: string
  replyTo?: string
  attachments?: Array<{ filename: string; content: Buffer | string }>
} & EmailBody
```

and `from: params.from ?? FROM_EMAIL` at the call. That is the whole change —
the single-chokepoint refactor in #33 is what makes it one line rather than ten.

### Resolver

```ts
// src/lib/email/from-address.ts
export async function fromAddressForOrg(orgId: string): Promise<string>
```

Returns the tenant's address when a row exists and is `verified`, otherwise
`FROM_EMAIL`. **Never throws** — a lookup failure must degrade to the platform
address, not break the send. The whole feature is cosmetic relative to
delivering the mail at all.

Cache per request. The digest cron sends per user in a loop within one org; a
database round trip per email is wasteful. An in-process `Map` keyed by orgId,
built at the start of each cron run, is sufficient — no shared cache, no
invalidation problem.

### Call sites

Seven sites gain `from: await fromAddressForOrg(orgId)`. `deliverInvoice()`
additionally gains `orgId` in its signature.

## 7. Interface

Settings → a new **Sending domain** section, admin only, alongside the existing
API keys and webhooks panels in `settings.ts`.

States it must render:

- **None** — explanation and a domain input. Make plain that mail currently
  sends from `agencybeats.com` and will continue to.
- **Pending** — the DNS records as a copyable table, a "Check now" button, and
  a note that propagation can take hours. Show *when* it was last checked.
- **Verified** — the active From address, an editable local part and display
  name, and a remove action.
- **Failed** — what Resend reports, which record is missing, and how to retry.

The local part and display name are editable without re-verification: they do
not change which domain is authorised.

New procedures in `trpc/routers/settings.ts`, matching existing conventions:
`getSendingDomain` (orgProcedure), `addSendingDomain`, `verifySendingDomain`,
`updateSendingIdentity`, `removeSendingDomain` (all adminProcedure).

## 8. Failure behaviour

| Situation | Behaviour |
|---|---|
| No domain configured | Send from `agencybeats.com`. Normal path. |
| Domain pending | Send from `agencybeats.com`. Not an error state. |
| Domain verified, records later deleted | Resend rejects; `sendEmail` returns `delivered: false` and logs. Daily cron flips status and notifies the admin. |
| Resend API unreachable during resolve | Fall back to `agencybeats.com`. Log. Never block the send. |
| Org deleted | `ON DELETE CASCADE` removes the row; a cleanup job deletes the Resend domain. |

The rule throughout: **a branding feature must never cost a delivery.**

## 9. Risks

**Plan quota — measured 2026-07-31.** The account is on **Resend Pro: 10
domains, 9 in use**. One slot free. One domain per tenant scales linearly with
signups, so exactly one agency could have a custom domain before the plan binds.

The answer is the plan tier, and only the plan tier. Two things that look like
alternatives are not:

- **Subdomain delegation does not help.** `acme.mail.agencybeats.com` is a
  separate domain entry in Resend and consumes quota identically to `acme.com`.
  Verified by registering a subdomain and watching the count rise. This was the
  fallback architecture the spec originally held in reserve; it does not exist.
- **The API does not enforce the cap.** An 11th domain was created successfully
  against a 10-domain plan. Resend accepts the write and reports the overage on
  the billing page instead. So `addSendingDomain` will never see a quota error,
  and exhaustion must be detected by counting our own rows — never by waiting
  for the provider to refuse.

Scale raises this to 1,000 domains, which is roughly a thousand agencies. The
operator can upgrade at any time, so the trigger is the first tenant who
actually wants white-label, not a hypothetical. Nothing in this design changes
between the two tiers.

`Reply-To`-only branding (see *Deliverability transfer* below) consumes no
domains at all and works on Pro today. It is the right offer for agencies
unwilling to touch DNS, independent of plan.

**Rate limit.** The account's API rate limit is **10 requests per second**. The
daily re-check in §5 walks every domain, so it must be throttled rather than
issued as an unbounded fan-out. At 1,000 domains an unthrottled sweep exceeds
the limit within the first second.

**Deliverability transfer.** Today all mail rides `agencybeats.com`'s
reputation. Move a tenant to a cold domain and their invites may land in spam —
worse than before, from the tenant's point of view. Consider warming guidance
in the UI, and keeping `Reply-To` on a tenant address as the lighter-touch
option for agencies who do not want to manage DNS at all.

**DMARC alignment.** Resend's DKIM signs with the tenant's domain, so alignment
holds — but only if the tenant's own DMARC policy permits it. An agency running
`p=reject` with a strict SPF will need Resend's records present and correct
before anything is delivered. Surface this in the setup screen.

**Verification is not ownership forever.** A tenant can point a domain, verify,
then transfer the domain away. The daily re-check is the mitigation.

## 10. Rollout

1. Migration, `domains.ts` wrapper, `from` on `sendEmail()`. No behaviour change.
2. Resolver plus the seven call sites. Still no behaviour change — no rows exist.
3. Settings UI and tRPC procedures. Feature becomes reachable.
4. Daily verification cron.
5. Dogfood: verify a domain you own and send yourself an invite before exposing
   it to tenants.

Each step ships independently and is inert until the next.

## 11. Open questions

- ~~Plan ceiling, and whether subdomain delegation is the better
  architecture.~~ **Answered 2026-07-31, see §9.** Pro, 10 domains, 9 used.
  Subdomain delegation is not an escape. Upgrade to Scale when the first tenant
  wants white-label; the design is unchanged either way.
- Should a tenant be able to send from a domain they use for their own
  Workspace mail? It works — Resend adds DKIM alongside — but the setup screen
  must not imply we are taking over their email.
- Whether to offer `Reply-To` -only branding as a first-class option for
  agencies unwilling to touch DNS, rather than only as a fallback.

The client portal was checked and sends no mail of its own — client-facing mail
reaches it via the invoice and notification paths already listed, so the table
in §3 is complete as of `8388c3a`.
