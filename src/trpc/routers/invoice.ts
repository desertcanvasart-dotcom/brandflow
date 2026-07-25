import { z } from 'zod/v4'
import { TRPCError } from '@trpc/server'
import { createTRPCRouter, orgProcedure, managerProcedure, authedProcedure } from '../init'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { logActivity } from '@/lib/activity/log'
import { deliverInvoice } from '@/lib/invoices/deliver'
import type { Database } from '@/types/database'

type InvoiceRow = Database['public']['Tables']['invoices']['Row']
type LineItemRow = Database['public']['Tables']['invoice_line_items']['Row']

const lineItemInput = z.object({
  description: z.string().min(1),
  quantity: z.number().min(0),
  /** Cents. */
  unitPrice: z.number().int(),
})

/**
 * Recompute totals from line items. Rounding happens once, here, so a
 * stored amount can never disagree with the sum of what it came from.
 */
function computeTotals<T extends { quantity: number; unitPrice: number }>(
  items: T[],
  taxRate: number | null | undefined,
) {
  const lines = items.map((i) => ({
    ...i,
    amount: Math.round(i.quantity * i.unitPrice),
  }))
  const subtotal = lines.reduce((sum, l) => sum + l.amount, 0)
  const taxAmount = taxRate ? Math.round(subtotal * (taxRate / 100)) : 0
  return { lines, subtotal, taxAmount, total: subtotal + taxAmount }
}

/** A sent invoice is a document of record — it stops being editable. */
function assertDraft(invoice: Pick<InvoiceRow, 'status' | 'reference'>) {
  if (invoice.status !== 'draft') {
    throw new TRPCError({
      code: 'BAD_REQUEST',
      message: `${invoice.reference} has been issued and can no longer be edited. Void it and raise a new one instead.`,
    })
  }
}

export const invoiceRouter = createTRPCRouter({
  // ── Agency side ───────────────────────────────────────────
  list: orgProcedure
    .input(
      z.object({
        brandId: z.string().uuid().optional(),
        status: z.enum(['draft', 'sent', 'paid', 'void']).optional(),
      }).optional(),
    )
    .query(async ({ ctx, input }) => {
      let query = ctx.supabase
        .from('invoices')
        .select('*, brands(name, logo_url)')
        .eq('organization_id', ctx.orgId)
        .order('number', { ascending: false })

      if (input?.brandId) query = query.eq('brand_id', input.brandId)
      if (input?.status) query = query.eq('status', input.status)

      const { data } = await query.returns<
        (InvoiceRow & { brands: { name: string; logo_url: string | null } | null })[]
      >()
      return data ?? []
    }),

  getById: authedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      // No org filter: RLS decides. Agency members match the org policy,
      // clients match the brand policy — and clients only ever see sent
      // invoices, never drafts.
      const { data, error } = await ctx.supabase
        .from('invoices')
        .select('*, brands(name, logo_url), invoice_line_items(*)')
        .eq('id', input.id)
        .single<InvoiceRow & {
          brands: { name: string; logo_url: string | null } | null
          invoice_line_items: LineItemRow[]
        }>()

      if (error || !data) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Invoice not found' })
      }
      data.invoice_line_items?.sort((a, b) => a.sort_order - b.sort_order)
      return data
    }),

  create: managerProcedure
    .input(
      z.object({
        brandId: z.string().uuid(),
        projectId: z.string().uuid().optional(),
        currency: z.string().length(3).default('USD'),
        issueDate: z.string().optional(),
        dueDate: z.string().optional(),
        taxRate: z.number().min(0).max(100).optional(),
        notes: z.string().optional(),
        lineItems: z.array(lineItemInput).default([]),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      // Atomic per-org counter — two invoices raised at the same instant
      // cannot take the same number.
      const { data: number, error: numErr } = await supabaseAdmin.rpc(
        'next_invoice_number' as never,
        { p_org: ctx.orgId } as never,
      )
      if (numErr || typeof number !== 'number') {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Could not allocate an invoice number',
        })
      }

      const { lines, subtotal, taxAmount, total } = computeTotals(
        input.lineItems,
        input.taxRate,
      )

      const { data: invoice, error } = await ctx.supabase
        .from('invoices')
        .insert({
          organization_id: ctx.orgId,
          brand_id: input.brandId,
          project_id: input.projectId ?? null,
          number,
          reference: `INV-${String(number).padStart(4, '0')}`,
          currency: input.currency,
          issue_date: input.issueDate ?? new Date().toISOString().slice(0, 10),
          due_date: input.dueDate ?? null,
          tax_rate: input.taxRate ?? null,
          subtotal,
          tax_amount: taxAmount,
          total,
          notes: input.notes ?? null,
          created_by: ctx.user.id,
        })
        .select()
        .single<InvoiceRow>()

      if (error || !invoice) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error?.message ?? 'Failed to create invoice',
        })
      }

      if (lines.length) {
        await ctx.supabase.from('invoice_line_items').insert(
          lines.map((l, i) => ({
            invoice_id: invoice.id,
            description: l.description,
            quantity: l.quantity,
            unit_price: l.unitPrice,
            amount: l.amount,
            sort_order: i,
          })),
        )
      }

      return invoice
    }),

  /** Replaces the whole draft — simpler and safer than patching line items. */
  update: managerProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        projectId: z.string().uuid().nullable().optional(),
        currency: z.string().length(3).optional(),
        issueDate: z.string().optional(),
        dueDate: z.string().nullable().optional(),
        taxRate: z.number().min(0).max(100).nullable().optional(),
        notes: z.string().nullable().optional(),
        lineItems: z.array(lineItemInput).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { data: existing } = await ctx.supabase
        .from('invoices')
        .select('id, status, reference, tax_rate')
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .single<Pick<InvoiceRow, 'id' | 'status' | 'reference' | 'tax_rate'>>()

      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Invoice not found' })
      assertDraft(existing)

      const updates: Record<string, unknown> = {}
      if (input.projectId !== undefined) updates.project_id = input.projectId
      if (input.currency !== undefined) updates.currency = input.currency
      if (input.issueDate !== undefined) updates.issue_date = input.issueDate
      if (input.dueDate !== undefined) updates.due_date = input.dueDate
      if (input.taxRate !== undefined) updates.tax_rate = input.taxRate
      if (input.notes !== undefined) updates.notes = input.notes

      if (input.lineItems) {
        const effectiveRate =
          input.taxRate !== undefined ? input.taxRate : existing.tax_rate
        const { lines, subtotal, taxAmount, total } = computeTotals(
          input.lineItems,
          effectiveRate,
        )
        updates.subtotal = subtotal
        updates.tax_amount = taxAmount
        updates.total = total

        await ctx.supabase.from('invoice_line_items').delete().eq('invoice_id', input.id)
        if (lines.length) {
          await ctx.supabase.from('invoice_line_items').insert(
            lines.map((l, i) => ({
              invoice_id: input.id,
              description: l.description,
              quantity: l.quantity,
              unit_price: l.unitPrice,
              amount: l.amount,
              sort_order: i,
            })),
          )
        }
      }

      const { data, error } = await ctx.supabase
        .from('invoices')
        .update(updates)
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .select()
        .single<InvoiceRow>()

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      return data
    }),

  /** draft → sent. This is the point the client can see it. */
  send: managerProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { data: existing } = await ctx.supabase
        .from('invoices')
        .select('*, brands(name), invoice_line_items(*)')
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .single<InvoiceRow & {
          brands: { name: string } | null
          invoice_line_items: LineItemRow[]
        }>()

      if (!existing) throw new TRPCError({ code: 'NOT_FOUND', message: 'Invoice not found' })
      assertDraft(existing)

      const { data, error } = await ctx.supabase
        .from('invoices')
        .update({ status: 'sent' as const, sent_at: new Date().toISOString() })
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .select()
        .single<InvoiceRow>()

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })

      // Render, store and email. Sending is best-effort: the invoice is
      // already 'sent', and a bounced email must not roll that back.
      let delivery: Awaited<ReturnType<typeof deliverInvoice>> | null = null
      try {
        const [{ data: org }, { data: contact }] = await Promise.all([
          ctx.supabase.from('organizations').select('name').eq('id', ctx.orgId).single<{ name: string }>(),
          ctx.supabase
            .from('brand_contacts')
            .select('email')
            .eq('brand_id', existing.brand_id)
            .not('email', 'is', null)
            .order('is_primary', { ascending: false })
            .limit(1)
            .maybeSingle<{ email: string | null }>(),
        ])

        delivery = await deliverInvoice(
          existing.id,
          {
            reference: existing.reference,
            status: 'sent',
            currency: existing.currency,
            issueDate: existing.issue_date,
            dueDate: existing.due_date,
            periodStart: existing.period_start,
            periodEnd: existing.period_end,
            subtotal: existing.subtotal,
            taxRate: existing.tax_rate,
            taxAmount: existing.tax_amount,
            total: existing.total,
            notes: existing.notes,
            agencyName: org?.name ?? 'Your agency',
            clientName: existing.brands?.name ?? 'Client',
            lineItems: [...(existing.invoice_line_items ?? [])]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((l) => ({
                description: l.description,
                quantity: Number(l.quantity),
                unitPrice: l.unit_price,
                amount: l.amount,
              })),
          },
          contact?.email ?? null,
        )

        await ctx.supabase
          .from('invoices')
          .update({ pdf_url: delivery.pdfUrl })
          .eq('id', input.id)
      } catch (err) {
        console.error('[invoice.send] delivery failed:', err)
      }

      try {
        await logActivity({
          supabase: ctx.supabase,
          orgId: ctx.orgId,
          actorId: ctx.user.id,
          action: 'invoice_sent',
          entityType: 'invoice',
          entityId: input.id,
          metadata: { reference: existing.reference, total: existing.total, emailed_to: delivery?.emailedTo ?? null },
        })
      } catch {
        // Never let the audit trail block the operation.
      }

      // Surface delivery outcome so the UI can report a bounced email
      // rather than implying the client received it.
      return { ...data, delivery }
    }),

  markPaid: managerProcedure
    .input(z.object({ id: z.string().uuid(), paidAt: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from('invoices')
        .update({
          status: 'paid' as const,
          paid_at: input.paidAt ?? new Date().toISOString(),
        })
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .in('status', ['sent'])
        .select()
        .single<InvoiceRow>()

      if (error || !data) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Only a sent invoice can be marked paid',
        })
      }
      return data
    }),

  /** Void rather than delete — an issued number must never disappear. */
  void: managerProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from('invoices')
        .update({ status: 'void' as const })
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .neq('status', 'paid')
        .select()
        .single<InvoiceRow>()

      if (error || !data) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'A paid invoice cannot be voided',
        })
      }
      return data
    }),

  /** Deleting is allowed only while a draft — nothing has been issued yet. */
  deleteDraft: managerProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { error } = await ctx.supabase
        .from('invoices')
        .delete()
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .eq('status', 'draft')

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      return { success: true }
    }),

  // ── Client portal ─────────────────────────────────────────
  listForBrand: authedProcedure
    .input(z.object({ brandId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      // RLS restricts this to brands the client has access to, and to
      // invoices that are no longer drafts.
      const { data } = await ctx.supabase
        .from('invoices')
        .select('*')
        .eq('brand_id', input.brandId)
        .order('number', { ascending: false })
        .returns<InvoiceRow[]>()

      return data ?? []
    }),
})
