'use client'

import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { Receipt, Download } from 'lucide-react'
import { trpc } from '@/trpc/client'
import { formatDate } from '@/lib/utils'
import { formatMoney } from '@/lib/money'

const STATUS_STYLES: Record<string, string> = {
  sent: 'bg-blue-100 text-blue-700',
  paid: 'bg-green-100 text-green-700',
  void: 'bg-red-100 text-red-700',
}

const STATUS_LABELS: Record<string, string> = {
  sent: 'Awaiting payment',
  paid: 'Paid',
  void: 'Void',
}

export function PortalInvoices({ brandId }: { brandId: string }) {
  const { data: invoices, isLoading } = trpc.invoice.listForBrand.useQuery({ brandId })

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
    )
  }

  // Drafts are filtered out by RLS, so anything here has genuinely been issued.
  if (!invoices?.length) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-dashed p-12">
        <div className="text-center">
          <Receipt className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <h3 className="mt-4 text-lg font-medium">No invoices yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Invoices from your agency will appear here.
          </p>
        </div>
      </div>
    )
  }

  const outstanding = invoices
    .filter((i) => i.status === 'sent')
    .reduce((sum, i) => sum + i.total, 0)

  return (
    <div className="space-y-4">
      {outstanding > 0 && (
        <div className="rounded-lg border bg-muted/30 p-3 text-sm">
          Outstanding balance:{' '}
          <span className="font-semibold">
            {formatMoney(outstanding, invoices[0].currency)}
          </span>
        </div>
      )}

      <div className="space-y-2">
        {invoices.map((inv) => (
          <Card key={inv.id}>
            <CardContent className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{inv.reference}</span>
                  <Badge className={`text-xs ${STATUS_STYLES[inv.status] ?? ''}`}>
                    {STATUS_LABELS[inv.status] ?? inv.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Issued {formatDate(inv.issue_date)}
                  {inv.due_date ? ` · due ${formatDate(inv.due_date)}` : ''}
                </p>
                {inv.notes && (
                  <p className="mt-1 text-xs text-muted-foreground">{inv.notes}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-semibold">
                  {formatMoney(inv.total, inv.currency)}
                </span>
                {inv.pdf_url && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={inv.pdf_url} target="_blank" rel="noopener noreferrer">
                      <Download className="mr-2 h-4 w-4" />
                      PDF
                    </a>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
