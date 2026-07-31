import { z } from 'zod/v4'
import { TRPCError } from '@trpc/server'
import { createTRPCRouter, managerProcedure, adminProcedure } from '../init'
import { encryptSecret, decryptSecret, credentialsEncryptionAvailable } from '@/lib/credentials/crypto'
import { logActivity } from '@/lib/activity/log'
import type { Database } from '@/types/database'

type CredentialRow = Database['public']['Tables']['brand_credentials']['Row']

/**
 * Client access credentials, per brand.
 *
 * Two rules shape every procedure here.
 *
 * The ciphertext never leaves the server. `list` selects explicit columns
 * rather than `*`, so a stored secret cannot ride along in a payload nobody
 * inspected; only `reveal` decrypts, one credential at a time, on purpose.
 *
 * Revealing is an event, not a read. Each one is written to the activity log
 * and stamped on the row, because the question that matters after someone
 * leaves the team is "what did they see, and when" — and that is
 * unanswerable unless it was recorded at the time.
 *
 * Manager and above throughout; delete is admin-only. See migration 042 for
 * why this is stricter than most tables in this app.
 */

const categoryEnum = z.enum([
  'hosting', 'domain', 'analytics', 'social', 'email', 'cms', 'advertising', 'other',
])

/** Columns safe to return in bulk — everything except the ciphertext. */
const SAFE_COLUMNS =
  'id, brand_id, label, category, username, url, notes, created_by, last_viewed_by, last_viewed_at, created_at, updated_at'

function assertEncryptionConfigured() {
  if (!credentialsEncryptionAvailable()) {
    throw new TRPCError({
      code: 'PRECONDITION_FAILED',
      message:
        'Credential storage is not configured on this deployment (CREDENTIALS_ENCRYPTION_KEY is missing).',
    })
  }
}

export const credentialRouter = createTRPCRouter({
  /** Whether the feature is usable here, so the UI can explain rather than fail. */
  isConfigured: managerProcedure.query(() => ({
    configured: credentialsEncryptionAvailable(),
  })),

  list: managerProcedure
    .input(z.object({ brandId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data } = await ctx.supabase
        .from('brand_credentials')
        .select(SAFE_COLUMNS)
        .eq('organization_id', ctx.orgId)
        .eq('brand_id', input.brandId)
        .order('category', { ascending: true })
        .order('label', { ascending: true })

      return data ?? []
    }),

  create: managerProcedure
    .input(z.object({
      brandId: z.string().uuid(),
      label: z.string().min(1).max(120),
      category: categoryEnum.default('other'),
      username: z.string().max(200).optional(),
      secret: z.string().min(1).max(2000),
      url: z.string().max(500).optional(),
      notes: z.string().max(2000).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      assertEncryptionConfigured()

      const { data, error } = await ctx.supabase
        .from('brand_credentials')
        .insert({
          organization_id: ctx.orgId,
          brand_id: input.brandId,
          label: input.label.trim(),
          category: input.category,
          username: input.username?.trim() || null,
          secret_encrypted: encryptSecret(input.secret),
          url: input.url?.trim() || null,
          notes: input.notes?.trim() || null,
          created_by: ctx.user.id,
        })
        .select(SAFE_COLUMNS)
        .single<Omit<CredentialRow, 'secret_encrypted' | 'organization_id'>>()

      if (error || !data) {
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Could not save the credential.' })
      }

      await logActivity({
        supabase: ctx.supabase,
        orgId: ctx.orgId,
        actorId: ctx.user.id,
        action: 'credential_created',
        entityType: 'credential',
        entityId: data.id,
        // Label and brand only. The secret, and the username that pairs with
        // it, stay out of a log that is broadly readable.
        metadata: { label: data.label, brandId: input.brandId },
      })

      return data
    }),

  /**
   * Decrypt one credential, and record that it happened.
   *
   * The audit write is awaited rather than fired and forgotten: a reveal that
   * was not logged is worse than a reveal that failed, so if the log cannot
   * be written the secret is not returned.
   */
  reveal: managerProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      assertEncryptionConfigured()

      const { data: row } = await ctx.supabase
        .from('brand_credentials')
        .select('id, label, brand_id, secret_encrypted')
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .single<Pick<CredentialRow, 'id' | 'label' | 'brand_id' | 'secret_encrypted'>>()

      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Credential not found' })

      let secret: string
      try {
        secret = decryptSecret(row.secret_encrypted)
      } catch {
        // Almost always a key that has changed since the value was written.
        // Say so plainly instead of returning an empty password.
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message:
            'This credential could not be decrypted — it was likely saved under a different encryption key.',
        })
      }

      await logActivity({
        supabase: ctx.supabase,
        orgId: ctx.orgId,
        actorId: ctx.user.id,
        action: 'credential_viewed',
        entityType: 'credential',
        entityId: row.id,
        metadata: { label: row.label, brandId: row.brand_id },
      })

      await ctx.supabase
        .from('brand_credentials')
        .update({ last_viewed_by: ctx.user.id, last_viewed_at: new Date().toISOString() })
        .eq('id', row.id)

      return { secret }
    }),

  update: managerProcedure
    .input(z.object({
      id: z.string().uuid(),
      label: z.string().min(1).max(120).optional(),
      category: categoryEnum.optional(),
      username: z.string().max(200).nullable().optional(),
      /** Omit to leave the stored secret untouched. */
      secret: z.string().min(1).max(2000).optional(),
      url: z.string().max(500).nullable().optional(),
      notes: z.string().max(2000).nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const updates: Record<string, unknown> = {}
      if (input.label !== undefined) updates.label = input.label.trim()
      if (input.category !== undefined) updates.category = input.category
      if (input.username !== undefined) updates.username = input.username?.trim() || null
      if (input.url !== undefined) updates.url = input.url?.trim() || null
      if (input.notes !== undefined) updates.notes = input.notes?.trim() || null
      if (input.secret !== undefined) {
        assertEncryptionConfigured()
        updates.secret_encrypted = encryptSecret(input.secret)
      }

      if (Object.keys(updates).length === 0) {
        throw new TRPCError({ code: 'BAD_REQUEST', message: 'Nothing to update' })
      }

      const { data, error } = await ctx.supabase
        .from('brand_credentials')
        .update(updates)
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .select(SAFE_COLUMNS)
        .single<Omit<CredentialRow, 'secret_encrypted' | 'organization_id'>>()

      if (error || !data) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Credential not found' })
      }

      await logActivity({
        supabase: ctx.supabase,
        orgId: ctx.orgId,
        actorId: ctx.user.id,
        action: 'credential_updated',
        entityType: 'credential',
        entityId: data.id,
        metadata: { label: data.label, secretChanged: input.secret !== undefined },
      })

      return data
    }),

  delete: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { data: row } = await ctx.supabase
        .from('brand_credentials')
        .select('id, label')
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .single<Pick<CredentialRow, 'id' | 'label'>>()

      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'Credential not found' })

      const { error } = await ctx.supabase
        .from('brand_credentials')
        .delete()
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)

      if (error) {
        throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Could not delete the credential.' })
      }

      // Logged after the fact so the record survives the row it describes.
      await logActivity({
        supabase: ctx.supabase,
        orgId: ctx.orgId,
        actorId: ctx.user.id,
        action: 'credential_deleted',
        entityType: 'credential',
        entityId: row.id,
        metadata: { label: row.label },
      })

      return { success: true }
    }),
})
