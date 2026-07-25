import { z } from 'zod/v4'
import { TRPCError } from '@trpc/server'
import { createTRPCRouter, orgProcedure, managerProcedure } from '../init'
import { supabaseAdmin } from '@/lib/supabase/admin'
import { generateDueInvoices, advance } from '@/lib/invoices/recurring'
import type { Database } from '@/types/database'

type ScheduleRow = Database['public']['Tables']['invoice_schedules']['Row']
type ScheduleLineRow = Database['public']['Tables']['invoice_schedule_line_items']['Row']

const cadenceEnum = z.enum(['monthly', 'quarterly', 'yearly'])

const lineInput = z.object({
  description: z.string().min(1),
  quantity: z.number().min(0),
  /** Cents. */
  unitPrice: z.number().int(),
})

const today = () => new Date().toISOString().slice(0, 10)

export const invoiceScheduleRouter = createTRPCRouter({
  list: orgProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from('invoice_schedules')
      .select('*, brands(name), invoice_schedule_line_items(*)')
      .eq('organization_id', ctx.orgId)
      .order('next_issue_date', { ascending: true })
      .returns<
        (ScheduleRow & {
          brands: { name: string } | null
          invoice_schedule_line_items: ScheduleLineRow[]
        })[]
      >()

    return data ?? []
  }),

  create: managerProcedure
    .input(
      z.object({
        brandId: z.string().uuid(),
        projectId: z.string().uuid().optional(),
        name: z.string().min(1),
        cadence: cadenceEnum.default('monthly'),
        currency: z.string().length(3).default('USD'),
        taxRate: z.number().min(0).max(100).optional(),
        notes: z.string().optional(),
        // Capped at 28 so the day exists in every month — see migration 035.
        anchorDay: z.number().int().min(1).max(28).default(1),
        firstIssueDate: z.string(),
        endDate: z.string().optional(),
        autoSend: z.boolean().default(false),
        lineItems: z.array(lineInput).min(1),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { data: schedule, error } = await ctx.supabase
        .from('invoice_schedules')
        .insert({
          organization_id: ctx.orgId,
          brand_id: input.brandId,
          project_id: input.projectId ?? null,
          name: input.name,
          cadence: input.cadence,
          currency: input.currency,
          tax_rate: input.taxRate ?? null,
          notes: input.notes ?? null,
          anchor_day: input.anchorDay,
          next_issue_date: input.firstIssueDate,
          end_date: input.endDate ?? null,
          auto_send: input.autoSend,
          created_by: ctx.user.id,
        })
        .select()
        .single<ScheduleRow>()

      if (error || !schedule) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: error?.message ?? 'Failed to create schedule',
        })
      }

      await ctx.supabase.from('invoice_schedule_line_items').insert(
        input.lineItems.map((l, i) => ({
          schedule_id: schedule.id,
          description: l.description,
          quantity: l.quantity,
          unit_price: l.unitPrice,
          sort_order: i,
        })),
      )

      return schedule
    }),

  update: managerProcedure
    .input(
      z.object({
        id: z.string().uuid(),
        name: z.string().min(1).optional(),
        cadence: cadenceEnum.optional(),
        currency: z.string().length(3).optional(),
        taxRate: z.number().min(0).max(100).nullable().optional(),
        notes: z.string().nullable().optional(),
        anchorDay: z.number().int().min(1).max(28).optional(),
        nextIssueDate: z.string().optional(),
        endDate: z.string().nullable().optional(),
        autoSend: z.boolean().optional(),
        isActive: z.boolean().optional(),
        lineItems: z.array(lineInput).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const updates: Record<string, unknown> = {}
      if (input.name !== undefined) updates.name = input.name
      if (input.cadence !== undefined) updates.cadence = input.cadence
      if (input.currency !== undefined) updates.currency = input.currency
      if (input.taxRate !== undefined) updates.tax_rate = input.taxRate
      if (input.notes !== undefined) updates.notes = input.notes
      if (input.anchorDay !== undefined) updates.anchor_day = input.anchorDay
      if (input.nextIssueDate !== undefined) updates.next_issue_date = input.nextIssueDate
      if (input.endDate !== undefined) updates.end_date = input.endDate
      if (input.autoSend !== undefined) updates.auto_send = input.autoSend
      if (input.isActive !== undefined) updates.is_active = input.isActive

      const { data, error } = await ctx.supabase
        .from('invoice_schedules')
        .update(updates)
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .select()
        .single<ScheduleRow>()

      if (error || !data) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'Schedule not found' })
      }

      // Invoices already issued keep the lines they were issued with —
      // editing a schedule changes what happens next, never the past.
      if (input.lineItems) {
        await ctx.supabase
          .from('invoice_schedule_line_items')
          .delete()
          .eq('schedule_id', input.id)
        await ctx.supabase.from('invoice_schedule_line_items').insert(
          input.lineItems.map((l, i) => ({
            schedule_id: input.id,
            description: l.description,
            quantity: l.quantity,
            unit_price: l.unitPrice,
            sort_order: i,
          })),
        )
      }

      return data
    }),

  delete: managerProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      // Invoices already generated survive: invoices.schedule_id is
      // ON DELETE SET NULL, so the billing history is never rewritten.
      const { error } = await ctx.supabase
        .from('invoice_schedules')
        .delete()
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)

      if (error) throw new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: error.message })
      return { success: true }
    }),

  /** What the next run would produce, without producing it. */
  due: orgProcedure.query(async ({ ctx }) => {
    const { data } = await ctx.supabase
      .from('invoice_schedules')
      .select('id, name, next_issue_date, brands(name)')
      .eq('organization_id', ctx.orgId)
      .eq('is_active', true)
      .lte('next_issue_date', today())
      .returns<
        { id: string; name: string; next_issue_date: string; brands: { name: string } | null }[]
      >()

    return data ?? []
  }),

  /**
   * Generate every due invoice for THIS organization, now.
   *
   * Exists because nothing currently runs the cron endpoints in this
   * deployment — a retainer that only bills when a scheduler fires would
   * never bill at all. Scoped to ctx.orgId, so a manager can only ever
   * trigger their own org's schedules.
   */
  runDue: managerProcedure.mutation(async ({ ctx }) => {
    const { data: schedules } = await supabaseAdmin
      .from('invoice_schedules')
      .select('*, invoice_schedule_line_items(*)')
      .eq('organization_id', ctx.orgId)
      .eq('is_active', true)
      .lte('next_issue_date', today())
      .returns<(ScheduleRow & { invoice_schedule_line_items: ScheduleLineRow[] })[]>()

    if (!schedules?.length) return { generated: [], skipped: [] }
    return generateDueInvoices(schedules)
  }),

  /** Preview of the dates a schedule will bill on. */
  upcoming: orgProcedure
    .input(z.object({ id: z.string().uuid(), count: z.number().min(1).max(12).default(3) }))
    .query(async ({ ctx, input }) => {
      const { data: schedule } = await ctx.supabase
        .from('invoice_schedules')
        .select('next_issue_date, cadence, anchor_day, end_date')
        .eq('id', input.id)
        .eq('organization_id', ctx.orgId)
        .single<Pick<ScheduleRow, 'next_issue_date' | 'cadence' | 'anchor_day' | 'end_date'>>()

      if (!schedule) return []

      const dates: string[] = []
      let cursor = schedule.next_issue_date
      for (let i = 0; i < input.count; i++) {
        if (schedule.end_date && cursor > schedule.end_date) break
        dates.push(cursor)
        cursor = advance(cursor, schedule.cadence, schedule.anchor_day)
      }
      return dates
    }),
})
