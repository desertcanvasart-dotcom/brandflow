'use client'

import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Repeat,
  MoreHorizontal,
  Plus,
  Play,
  Pause,
  Trash2,
  Loader2,
  Zap,
} from 'lucide-react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { formatDate } from '@/lib/utils'
import { formatMoney } from '@/lib/money'
import { ScheduleFormDialog } from './schedule-form-dialog'

const CADENCE_LABELS: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
}

export function RecurringSchedules({ canManage }: { canManage: boolean }) {
  const utils = trpc.useUtils()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | undefined>()

  const { data: schedules, isLoading } = trpc.invoiceSchedule.list.useQuery()
  const { data: due } = trpc.invoiceSchedule.due.useQuery()

  const refresh = () => {
    utils.invoiceSchedule.list.invalidate()
    utils.invoiceSchedule.due.invalidate()
    utils.invoice.list.invalidate()
  }
  const onError = (err: { message: string }) => toast.error(err.message)

  const runMutation = trpc.invoiceSchedule.runDue.useMutation({
    onSuccess: (res) => {
      refresh()
      const n = res.generated.length
      if (n === 0) {
        toast.info(
          res.skipped.length
            ? `Nothing generated — ${res.skipped[0].reason}`
            : 'Nothing was due',
        )
      } else {
        // Auto-send schedules email the client as part of generation, so
        // "generated" alone would imply a delivery that may not have
        // happened.
        const undelivered = res.generated.filter((g) => g.deliveryError).length
        if (undelivered) {
          toast.warning(
            `Generated ${n} invoice${n === 1 ? '' : 's'}, but ${undelivered} could not be emailed`,
          )
        } else {
          toast.success(`Generated ${n} invoice${n === 1 ? '' : 's'}`)
        }
      }
    },
    onError,
  })

  const updateMutation = trpc.invoiceSchedule.update.useMutation({
    onSuccess: () => {
      refresh()
      toast.success('Schedule updated')
    },
    onError,
  })

  const deleteMutation = trpc.invoiceSchedule.delete.useMutation({
    onSuccess: () => {
      refresh()
      toast.success('Schedule deleted — invoices already issued are kept')
    },
    onError,
  })

  function amountOf(s: {
    invoice_schedule_line_items: { quantity: number; unit_price: number }[]
    tax_rate: number | null
  }) {
    const subtotal = (s.invoice_schedule_line_items ?? []).reduce(
      (sum, l) => sum + Math.round(Number(l.quantity) * l.unit_price),
      0,
    )
    return s.tax_rate ? subtotal + Math.round(subtotal * (Number(s.tax_rate) / 100)) : subtotal
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          Retainers. Each schedule issues an invoice every period — as a draft unless you
          turn on auto-send.
        </p>
        {canManage && (
          <Button
            onClick={() => {
              setEditingId(undefined)
              setDialogOpen(true)
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            New retainer
          </Button>
        )}
      </div>

      {/* Nothing runs the cron in this deployment, so due work is surfaced
          here with a manual trigger rather than silently waiting. */}
      {canManage && !!due?.length && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:bg-amber-950/20">
          <div className="text-sm">
            <span className="font-medium">
              {due.length} schedule{due.length === 1 ? '' : 's'} due
            </span>
            <span className="text-muted-foreground">
              {' '}
              — {due.map((d) => d.brands?.name ?? d.name).join(', ')}
            </span>
          </div>
          <Button
            size="sm"
            onClick={() => runMutation.mutate()}
            disabled={runMutation.isPending}
          >
            {runMutation.isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Zap className="mr-2 h-4 w-4" />
            )}
            Generate due invoices
          </Button>
        </div>
      )}

      {isLoading ? (
        <Card className="animate-pulse">
          <CardContent className="h-20" />
        </Card>
      ) : !schedules?.length ? (
        <div className="flex items-center justify-center rounded-lg border border-dashed p-12">
          <div className="text-center">
            <Repeat className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <h3 className="mt-4 text-lg font-medium">No retainers yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Set one up to bill a client the same amount every month.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {schedules.map((s) => (
            <Card key={s.id} className={s.is_active ? '' : 'opacity-60'}>
              <CardContent className="flex items-center justify-between gap-4 p-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{s.name}</span>
                    <Badge variant="outline" className="text-xs">
                      {CADENCE_LABELS[s.cadence] ?? s.cadence}
                    </Badge>
                    {s.auto_send && (
                      <Badge className="bg-blue-100 text-blue-700 text-xs">Auto-send</Badge>
                    )}
                    {!s.is_active && (
                      <Badge className="bg-gray-100 text-gray-700 text-xs">Paused</Badge>
                    )}
                  </div>
                  <p className="truncate text-sm text-muted-foreground">
                    {s.brands?.name ?? 'Unknown client'} · next{' '}
                    {formatDate(s.next_issue_date)}
                    {s.end_date ? ` · ends ${formatDate(s.end_date)}` : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-semibold">
                    {formatMoney(amountOf(s), s.currency)}
                  </span>
                  {canManage && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            setEditingId(s.id)
                            setDialogOpen(true)
                          }}
                        >
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() =>
                            updateMutation.mutate({ id: s.id, isActive: !s.is_active })
                          }
                        >
                          {s.is_active ? (
                            <>
                              <Pause className="mr-2 h-4 w-4" />
                              Pause
                            </>
                          ) : (
                            <>
                              <Play className="mr-2 h-4 w-4" />
                              Resume
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onSelect={() => deleteMutation.mutate({ id: s.id })}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {canManage && (
        <ScheduleFormDialog
          scheduleId={editingId}
          open={dialogOpen}
          onOpenChange={(o) => {
            setDialogOpen(o)
            if (!o) setEditingId(undefined)
          }}
        />
      )}
    </div>
  )
}
