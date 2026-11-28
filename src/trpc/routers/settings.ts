import { z } from 'zod/v4'
import { TRPCError } from '@trpc/server'
import { createTRPCRouter, orgProcedure, adminProcedure } from '../init'
import type { Database, Json } from '@/types/database'
import {
  createSendingDomain,
  formatFromAddress,
  getSendingDomain as getSendingDomainFromProvider,
  removeSendingDomain as removeDomainFromProvider,
  verifySendingDomain as verifyDomainWithProvider,
} from '@/lib/email/domains'
import { generateApiKey } from '@/lib/api-keys'
import { API_KEY_SCOPES } from '@/lib/api-key-scopes'

type MemberRow = Database['public']['Tables']['organization_members']['Row']
type ApiKeyRow = Database['public']['Tables']['api_keys']['Row']
type WebhookLogRow = Database['public']['Tables']['webhook_delivery_logs']['Row']
type ActivityLogRow = Database['public']['Tables']['activity_logs']['Row']
type AuditLogEntry = ActivityLogRow & {
  organization_members: { display_name: string; avatar_url: string | null } | null
}
type SendingDomainRow = Database['public']['Tables']['organization_sending_domains']['Row']

// These mirror the CHECK constraints in 037. Duplicated deliberately: the
// database is the guarantee, this is the error message. A tenant should be
// told "enter a valid domain", not handed a constraint violation.
const DOMAIN_RE = /^[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]*[A-Za-z0-9])?)+$/
const LOCAL_PART_RE = /^[A-Za-z0-9._%+-]+$/
const DISPLAY_NAME_RE = /^[^<>"\r\n]*$/

/** Tenants may not send as the platform, or as anything beneath it. */
const PLATFORM_DOMAIN = 'agencybeats.com'

export const settingsRouter = createTRPCRouter({
  // ── Profile (self-editing) ──────────────────────────────────
  getProfile: orgProcedure
    .query(async ({ ctx }) => {
      const { data } = await ctx.supabase
        .from('organization_members')
        .select('*')
        .eq('organization_id', ctx.orgId)
        .eq('user_id', ctx.user.id)
        .single<MemberRow>()

      // Get email from auth user
      return {
        ...data,
        email: ctx.user.email,
      }
    }),

  updateProfile: orgProcedure
    .input(z.object({
      displayName: z.string().min(1).max(100).optional(),
      avatarUrl: z.string().optional(),
      timezone: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const updates: Record<string, unknown> = {}
      if (input.displayName !== undefined) updates.display_name = input.displayName
      if (input.avatarUrl !== undefined) updates.avatar_url = input.avatarUrl
      if (input.timezone !== undefined) updates.timezone = input.timezone

      const { data, error } = await ctx.supabase
        .from('organization_members')
        .update(updates)
        .eq('organization_id', ctx.orgId)
        .eq('user_id', ctx.user.id)
        .select()
        .single()

      if (error) throw error
      return data
    }),

  changeEmail: orgProcedure
    .input(z.object({ newEmail: z.email() }))
    .mutation(async ({ ctx, input }) => {
      const { error } = await ctx.supabase.auth.updateUser({
        email: input.newEmail,
      })
      if (error) throw new Error(error.message)
      return { success: true, message: 'Check your new email to confirm the change' }
    }),

  changePassword: orgProcedure
    .input(z.object({ newPassword: z.string().min(8) }))
    .mutation(async ({ ctx, input }) => {
      const { error } = await ctx.supabase.auth.updateUser({
        password: input.newPassword,
      })
      if (error) throw new Error(error.message)
      return { success: true }
    }),

  // ── API Keys ────────────────────────────────────────────────
  generateApiKey: adminProcedure
    .input(z.object({
      name: z.string().min(1).max(100),
      // At least one: a key with no scopes is refused by every agent route,
      // so creating one would only produce a credential that does nothing.
      scopes: z.array(z.enum(API_KEY_SCOPES)).min(1).max(API_KEY_SCOPES.length),
    }))
    .mutation(async ({ ctx, input }) => {
      const { rawKey, keyPrefix, keyHash } = generateApiKey()

      const { data, error } = await ctx.supabase
        .from('api_keys')
        .insert({
          organization_id: ctx.orgId,
          created_by: ctx.user.id,
          name: input.name,
          key_prefix: keyPrefix,
          key_hash: keyHash,
          scopes: Array.from(new Set(input.scopes)),
        })
        .select()
        .single<ApiKeyRow>()

      if (error) throw new Error('Failed to create API key')

      // Return the full key ONCE
      return {
        ...data,
        fullKey: rawKey,
      }
    }),

  listApiKeys: adminProcedure
    .query(async ({ ctx }) => {
      const { data } = await ctx.supabase
        .from('api_keys')
        .select('*')
        .eq('organization_id', ctx.orgId)
        .order('created_at', { ascending: false })
        .returns<ApiKeyRow[]>()

      // A key stops working when its creator is no longer an active member
      // (src/lib/agent-auth.ts); flag it so the list doesn't look healthy.
      const { data: activeMembers } = await ctx.supabase
        .from('organization_members')
        .select('user_id')
        .eq('organization_id', ctx.orgId)
        .eq('is_active', true)
      const active = new Set((activeMembers ?? []).map((m) => m.user_id))

      // Never return key_hash
      return (data ?? []).map(({ key_hash: _hash, ...rest }) => ({
        ...rest,
        creatorActive: active.has(rest.created_by),
      }))
    }),

  revokeApiKey: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { error } = await ctx.supabase
        .from('api_keys')
        .update({
          is_revoked: true,
          revoked_at: new Date().toISOString(),
        })
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)

      if (error) throw new Error('Failed to revoke API key')
      return { success: true }
    }),

  // ── Webhook Delivery Logs ───────────────────────────────────
  getWebhookDeliveryLogs: adminProcedure
    .input(z.object({
      integrationId: z.string().uuid(),
      limit: z.number().min(1).max(100).optional().default(50),
    }))
    .query(async ({ ctx, input }) => {
      const { data } = await ctx.supabase
        .from('webhook_delivery_logs')
        .select('*')
        .eq('organization_id', ctx.orgId)
        .eq('integration_id', input.integrationId)
        .order('created_at', { ascending: false })
        .limit(input.limit)
        .returns<WebhookLogRow[]>()

      return data ?? []
    }),

  retryWebhookDelivery: adminProcedure
    .input(z.object({ logId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      // Fetch the original log entry
      type LogWithIntegration = WebhookLogRow & {
        organization_integrations: { config: Record<string, unknown> }
      }
      const { data: logEntry } = await ctx.supabase
        .from('webhook_delivery_logs')
        .select('*, organization_integrations!inner(config)')
        .eq('id', input.logId)
        .eq('organization_id', ctx.orgId)
        .single<LogWithIntegration>()

      if (!logEntry) throw new Error('Delivery log not found')

      const config = logEntry.organization_integrations?.config
      const url = config?.endpoint_url as string
      if (!url) throw new Error('Webhook URL not found')

      // Retry the delivery
      const startTime = Date.now()
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(logEntry.payload),
          signal: AbortSignal.timeout(10000),
        })

        const responseBody = await response.text()
        const responseTime = Date.now() - startTime

        // Log the retry
        await ctx.supabase.from('webhook_delivery_logs').insert({
          organization_id: ctx.orgId,
          integration_id: logEntry.integration_id,
          event_type: logEntry.event_type,
          payload: logEntry.payload,
          status_code: response.status,
          response_time_ms: responseTime,
          response_body: responseBody.substring(0, 1000),
          attempt_number: (logEntry.attempt_number ?? 0) + 1,
        })

        return { success: response.ok, statusCode: response.status }
      } catch (err) {
        const responseTime = Date.now() - startTime
        await ctx.supabase.from('webhook_delivery_logs').insert({
          organization_id: ctx.orgId,
          integration_id: logEntry.integration_id,
          event_type: logEntry.event_type,
          payload: logEntry.payload,
          error_message: err instanceof Error ? err.message : 'Unknown error',
          response_time_ms: responseTime,
          attempt_number: (logEntry.attempt_number ?? 0) + 1,
        })

        throw new Error('Webhook delivery failed')
      }
    }),

  testWebhook: adminProcedure
    .input(z.object({
      integrationId: z.string().uuid(),
      url: z.string().url(),
    }))
    .mutation(async ({ ctx, input }) => {
      const testPayload = {
        event: 'test',
        timestamp: new Date().toISOString(),
        organization_id: ctx.orgId,
        data: {
          message: 'This is a test webhook delivery from Agency Beats',
        },
      }

      const startTime = Date.now()
      try {
        const response = await fetch(input.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(testPayload),
          signal: AbortSignal.timeout(10000),
        })

        const responseBody = await response.text()
        const responseTime = Date.now() - startTime

        // Log the test delivery
        await ctx.supabase.from('webhook_delivery_logs').insert({
          organization_id: ctx.orgId,
          integration_id: input.integrationId,
          event_type: 'test',
          payload: testPayload,
          status_code: response.status,
          response_time_ms: responseTime,
          response_body: responseBody.substring(0, 1000),
          attempt_number: 1,
        })

        return { success: response.ok, statusCode: response.status, responseTime }
      } catch (err) {
        const responseTime = Date.now() - startTime
        await ctx.supabase.from('webhook_delivery_logs').insert({
          organization_id: ctx.orgId,
          integration_id: input.integrationId,
          event_type: 'test',
          payload: testPayload,
          error_message: err instanceof Error ? err.message : 'Unknown error',
          response_time_ms: responseTime,
          attempt_number: 1,
        })

        return {
          success: false,
          error: err instanceof Error ? err.message : 'Unknown error',
          responseTime,
        }
      }
    }),

  // ── Audit Log ───────────────────────────────────────────────
  getAuditLog: adminProcedure
    .input(z.object({
      limit: z.number().min(1).max(200).optional().default(100),
      cursor: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      let query = ctx.supabase
        .from('activity_logs')
        .select('*, organization_members!activity_logs_actor_id_fkey(display_name, avatar_url)')
        .eq('organization_id', ctx.orgId)
        .order('created_at', { ascending: false })
        .limit(input.limit + 1)

      if (input.cursor) {
        query = query.lt('created_at', input.cursor)
      }

      const { data } = await query.returns<AuditLogEntry[]>()

      const items = data ?? []
      const hasMore = items.length > input.limit
      const trimmed = hasMore ? items.slice(0, input.limit) : items

      return {
        items: trimmed,
        nextCursor: hasMore ? trimmed[trimmed.length - 1]?.created_at : undefined,
      }
    }),

  // ── Google Calendar Connections ─────────────────────────────
  getGoogleCalendarConnections: orgProcedure
    .query(async ({ ctx }) => {
      const { data } = await ctx.supabase
        .from('google_calendar_connections')
        .select('id, email_address, display_name, last_synced_at, is_active, created_at')
        .eq('organization_id', ctx.orgId)

      return data ?? []
    }),

  // ── Sending Domain (white-label outbound) ───────────────────
  // See docs/SPEC-tenant-sending-domains.md. Reads are org-wide because
  // every member benefits from seeing which address their mail leaves
  // from; writes are admin-only because this changes who the agency
  // appears to be.
  getSendingDomain: orgProcedure
    .query(async ({ ctx }) => {
      const { data } = await ctx.supabase
        .from('organization_sending_domains')
        .select('*')
        .eq('organization_id', ctx.orgId)
        .maybeSingle<SendingDomainRow>()

      if (!data) return null

      return {
        ...data,
        /** What the From header will actually read once verified. */
        fromAddress: formatFromAddress({
          localPart: data.from_local_part,
          domain: data.domain,
          displayName: data.from_display_name,
        }),
      }
    }),

  addSendingDomain: adminProcedure
    .input(z.object({ domain: z.string().min(3).max(253).regex(DOMAIN_RE, 'Enter a valid domain, e.g. acme.com') }))
    .mutation(async ({ ctx, input }) => {
      const domain = input.domain.trim().toLowerCase()

      // The platform's own domain is not available to tenants: a tenant
      // sending as agencybeats.com would be indistinguishable from us.
      if (domain === PLATFORM_DOMAIN || domain.endsWith(`.${PLATFORM_DOMAIN}`)) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'That domain is not available.' })
      }

      // Register with Resend first. Writing the row first would leave a
      // record claiming a domain that Resend never accepted, and the
      // unique index would then block the retry.
      const created = await createSendingDomain(domain)
      if (!created.ok || !created.resendDomainId) {
        // Resend's rejection text is not written for end users — a domain
        // already registered to the account comes back as "Unable to fetch
        // data. The request could not be resolved.", which reads like a
        // network fault and suggests no action. The provider's wording is
        // already logged in domains.ts; give the admin something they can
        // act on instead of passing it through.
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message:
            `Could not register ${domain}. It may already be set up for sending, ` +
            `or the domain may not be one we can send from. Check the address and try again.`,
        })
      }

      const { data, error } = await ctx.supabase
        .from('organization_sending_domains')
        .insert({
          organization_id: ctx.orgId,
          domain,
          resend_domain_id: created.resendDomainId,
          status: created.status ?? 'not_started',
          dns_records: created.records as unknown as Json,
          last_checked_at: new Date().toISOString(),
        })
        .select()
        .single<SendingDomainRow>()

      if (error) {
        // Do not strand the domain in the Resend account: an orphan still
        // counts against the plan's quota, invisibly.
        await removeDomainFromProvider(created.resendDomainId)
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'That domain is already in use.',
        })
      }

      return data
    }),

  verifySendingDomain: adminProcedure
    .mutation(async ({ ctx }) => {
      const { data: row } = await ctx.supabase
        .from('organization_sending_domains')
        .select('id, resend_domain_id')
        .eq('organization_id', ctx.orgId)
        .maybeSingle<Pick<SendingDomainRow, 'id' | 'resend_domain_id'>>()

      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'No sending domain configured.' })

      // Read before nudging. `POST /verify` restarts verification, so a
      // domain that is already verified reports `pending` for a moment
      // afterwards — asking first and reading second meant a genuinely
      // verified domain could never be recorded as verified, because every
      // check reset the very state it was trying to observe.
      let current = await getSendingDomainFromProvider(row.resend_domain_id)

      if (current.ok && current.status !== 'verified') {
        await verifyDomainWithProvider(row.resend_domain_id)
        current = await getSendingDomainFromProvider(row.resend_domain_id)
      }

      if (!current.ok) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: current.error ?? 'Could not check the domain.',
        })
      }

      const status = current.status ?? 'pending'
      const now = new Date().toISOString()

      const { data } = await ctx.supabase
        .from('organization_sending_domains')
        .update({
          status,
          dns_records: current.records as unknown as Json,
          last_checked_at: now,
          verified_at: status === 'verified' ? now : null,
        })
        .eq('id', row.id)
        .select()
        .single<SendingDomainRow>()

      return data
    }),

  /**
   * Changes the mailbox and display name only.
   *
   * Neither affects which domain is authorised, so this deliberately does
   * not reset verification — forcing a tenant back through DNS to rename
   * `noreply` to `hello` would be punitive and pointless.
   */
  updateSendingIdentity: adminProcedure
    .input(
      z.object({
        localPart: z.string().min(1).max(64).regex(LOCAL_PART_RE, 'Use letters, numbers and . _ % + - only'),
        displayName: z.string().max(100).regex(DISPLAY_NAME_RE, 'Cannot contain < > " or line breaks').nullable(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from('organization_sending_domains')
        .update({
          from_local_part: input.localPart,
          from_display_name: input.displayName?.trim() || null,
        })
        .eq('organization_id', ctx.orgId)
        .select()
        .single<SendingDomainRow>()

      if (error) throw new TRPCError({ code: 'BAD_REQUEST', message: 'Could not update the sender identity.' })
      return data
    }),

  removeSendingDomain: adminProcedure
    .mutation(async ({ ctx }) => {
      const { data: row } = await ctx.supabase
        .from('organization_sending_domains')
        .select('id, resend_domain_id')
        .eq('organization_id', ctx.orgId)
        .maybeSingle<Pick<SendingDomainRow, 'id' | 'resend_domain_id'>>()

      if (!row) return { success: true }

      // Delete our row regardless of what Resend says. A failed provider
      // call must not trap the tenant with a domain they cannot remove;
      // the orphan is recoverable, a stuck row is not.
      const removal = await removeDomainFromProvider(row.resend_domain_id)
      if (!removal.ok) {
        console.error('[settings] Resend domain not removed, continuing:', removal.error)
      }

      await ctx.supabase
        .from('organization_sending_domains')
        .delete()
        .eq('id', row.id)

      return { success: true }
    }),
})
