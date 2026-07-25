'use client'

import { useState } from 'react'
import { TopBar } from '@/components/layout/top-bar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { FileText, MoreHorizontal, Plus, Send, CheckCircle, Ban, Trash2 } from 'lucide-react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { formatDate } from '@/lib/utils'
import { formatMoney } from '@/lib/money'
import { usePermissions } from '@/hooks/use-permissions'
import { InvoiceFormDialog } from '@/components/invoices/invoice-form-dialog'
import { RecurringSchedules } from '@/components/invoices/recurring-schedules'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { InvoiceStatus } from '@/types/enums'

const STATUS_STYLES: Record<InvoiceStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  sent: 'bg-blue-100 text-blue-700',
  paid: 'bg-green-100 text-green-700',
  void: 'bg-red-100 text-red-700',
}

const FILTERS: { value: string; label: string }[] = [
  { value: 'all', label: 'All invoices' },
  { value: 'draft', label: 'Drafts' },
  { value: 'sent', label: 'Sent' },
  { value: 'paid', label: 'Paid' },
  { value: 'void', label: 'Void' },
]

export default function InvoicesPage() {
  const utils = trpc.useUtils()
  const { canManageProjects } = usePermissions()
  const [status, setStatus] = useState('all')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | undefined>()

  const { data: invoices, isLoading } = trpc.invoice.list.useQuery(
    status === 'all' ? {} : { status: status as InvoiceStatus },
  )

  const refresh = () => utils.invoice.list.invalidate()
  const onError = (err: { message: string }) => toast.error(err.message)

  const sendMutation = trpc.invoice.send.useMutation({
    onSuccess: (inv) => {
      refresh()
      // The invoice is sent either way — the client can see it in the
      // portal. Only the email may have failed, so say which.
      if (inv?.delivery?.emailError) {
        toast.warning(
          `${inv.reference} is visible in the client portal, but the email failed: ${inv.delivery.emailError}`,
          { duration: 8000 },
        )
      } else if (inv?.delivery?.emailedTo) {
        toast.success(`${inv.reference} emailed to ${inv.delivery.emailedTo}`)
      } else {
        toast.success(`${inv?.reference} sent — your client can now see it`)
      }
    },
    onError,
  })
  const paidMutation = trpc.invoice.markPaid.useMutation({
    onSuccess: () => {
      refresh()
      toast.success('Marked paid')
    },
    onError,
  })
  const voidMutation = trpc.invoice.void.useMutation({
    onSuccess: () => {
      refresh()
      toast.success('Invoice voided')
    },
    onError,
  })
  const deleteMutation = trpc.invoice.deleteDraft.useMutation({
    onSuccess: () => {
      refresh()
      toast.success('Draft deleted')
    },
    onError,
  })

  const outstanding = (invoices ?? [])
    .filter((i) => i.status === 'sent')
    .reduce((sum, i) => sum + i.total, 0)

  function openNew() {
    setEditingId(undefined)
    setDialogOpen(true)
  }

  return (
    <>
      <TopBar title="Invoices" />
      <div className="flex flex-col gap-6 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Invoices</h2>
            <p className="text-sm text-muted-foreground">
              Bill your clients. Nothing is visible to them until you send it.
            </p>
          </div>
          {canManageProjects && (
            <Button onClick={openNew}>
              <Plus className="mr-2 h-4 w-4" />
              New invoice
            </Button>
          )}
        </div>

        <Tabs defaultValue="invoices" className="w-full">
          <TabsList>
            <TabsTrigger value="invoices">Invoices</TabsTrigger>
            <TabsTrigger value="recurring">Recurring</TabsTrigger>
          </TabsList>

          <TabsContent value="recurring" className="mt-6">
            <RecurringSchedules canManage={canManageProjects} />
          </TabsContent>

          <TabsContent value="invoices" className="mt-6 space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FILTERS.map((f) => (
                <SelectItem key={f.value} value={f.value}>
                  {f.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {outstanding > 0 && (
            <span className="text-sm text-muted-foreground">
              Outstanding:{' '}
              <span className="font-medium text-foreground">
                {formatMoney(outstanding, invoices?.[0]?.currency ?? 'USD')}
              </span>
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="h-16" />
              </Card>
            ))}
          </div>
        ) : !invoices?.length ? (
          <div className="flex items-center justify-center rounded-lg border border-dashed p-12">
            <div className="text-center">
              <FileText className="mx-auto h-10 w-10 text-muted-foreground/50" />
              <h3 className="mt-4 text-lg font-medium">No invoices yet</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Create one to bill a client for work you&apos;ve delivered.
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {invoices.map((inv) => (
              <Card key={inv.id}>
                <CardContent className="flex items-center justify-between gap-4 p-4">
                  <div className="flex min-w-0 items-center gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{inv.reference}</span>
                        <Badge className={`text-xs ${STATUS_STYLES[inv.status]}`}>
                          {inv.status}
                        </Badge>
                      </div>
                      <p className="truncate text-sm text-muted-foreground">
                        {inv.brands?.name ?? 'Unknown client'} · issued{' '}
                        {formatDate(inv.issue_date)}
                        {inv.due_date ? ` · due ${formatDate(inv.due_date)}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-semibold">
                      {formatMoney(inv.total, inv.currency)}
                    </span>
                    {canManageProjects && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {inv.status === 'draft' && (
                            <>
                              <DropdownMenuItem
                                onSelect={() => {
                                  setEditingId(inv.id)
                                  setDialogOpen(true)
                                }}
                              >
                                Edit draft
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => sendMutation.mutate({ id: inv.id })}
                              >
                                <Send className="mr-2 h-4 w-4" />
                                Send to client
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => deleteMutation.mutate({ id: inv.id })}
                              >
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete draft
                              </DropdownMenuItem>
                            </>
                          )}
                          {inv.status === 'sent' && (
                            <>
                              <DropdownMenuItem
                                onSelect={() => paidMutation.mutate({ id: inv.id })}
                              >
                                <CheckCircle className="mr-2 h-4 w-4" />
                                Mark paid
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => voidMutation.mutate({ id: inv.id })}
                              >
                                <Ban className="mr-2 h-4 w-4" />
                                Void
                              </DropdownMenuItem>
                            </>
                          )}
                          {(inv.status === 'paid' || inv.status === 'void') &&
                            !inv.pdf_url && (
                              <DropdownMenuItem disabled>
                                No actions — this invoice is closed
                              </DropdownMenuItem>
                            )}
                          {inv.pdf_url && (
                            <>
                              {inv.status !== 'draft' && <DropdownMenuSeparator />}
                              <DropdownMenuItem asChild>
                                <a
                                  href={inv.pdf_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <FileText className="mr-2 h-4 w-4" />
                                  Download PDF
                                </a>
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {canManageProjects && (
          <InvoiceFormDialog
            invoiceId={editingId}
            open={dialogOpen}
            onOpenChange={(o) => {
              setDialogOpen(o)
              if (!o) setEditingId(undefined)
            }}
          />
        )}
          </TabsContent>
        </Tabs>
      </div>
    </>
  )
}
