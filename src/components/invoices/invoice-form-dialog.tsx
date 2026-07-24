'use client'

import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2, Plus, Trash2 } from 'lucide-react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { formatMoney } from '@/lib/money'

interface DraftLine {
  description: string
  quantity: string
  unitPrice: string
}

const EMPTY_LINE: DraftLine = { description: '', quantity: '1', unitPrice: '' }

const CURRENCIES = ['USD', 'EUR', 'GBP', 'EGP', 'AED', 'SAR']

interface InvoiceFormDialogProps {
  /** Omit to create; pass an id to edit an existing draft. */
  invoiceId?: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function InvoiceFormDialog({
  invoiceId,
  open,
  onOpenChange,
}: InvoiceFormDialogProps) {
  const utils = trpc.useUtils()
  const { data: brands } = trpc.brand.list.useQuery()
  const { data: existing } = trpc.invoice.getById.useQuery(
    { id: invoiceId ?? '' },
    { enabled: !!invoiceId && open },
  )

  const [brandId, setBrandId] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [issueDate, setIssueDate] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [taxRate, setTaxRate] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState<DraftLine[]>([{ ...EMPTY_LINE }])

  // Seed from the invoice being edited, or reset for a new one.
  useEffect(() => {
    if (!open) return
    if (existing) {
      setBrandId(existing.brand_id)
      setCurrency(existing.currency)
      setIssueDate(existing.issue_date)
      setDueDate(existing.due_date ?? '')
      setTaxRate(existing.tax_rate != null ? String(existing.tax_rate) : '')
      setNotes(existing.notes ?? '')
      setLines(
        existing.invoice_line_items?.length
          ? existing.invoice_line_items.map((l) => ({
              description: l.description,
              quantity: String(l.quantity),
              unitPrice: (l.unit_price / 100).toFixed(2),
            }))
          : [{ ...EMPTY_LINE }],
      )
    } else if (!invoiceId) {
      setBrandId('')
      setCurrency('USD')
      setIssueDate(new Date().toISOString().slice(0, 10))
      setDueDate('')
      setTaxRate('')
      setNotes('')
      setLines([{ ...EMPTY_LINE }])
    }
  }, [open, existing, invoiceId])

  const onDone = () => {
    utils.invoice.list.invalidate()
    if (invoiceId) utils.invoice.getById.invalidate({ id: invoiceId })
    onOpenChange(false)
  }

  const createMutation = trpc.invoice.create.useMutation({
    onSuccess: () => {
      toast.success('Draft invoice created')
      onDone()
    },
    onError: (err) => toast.error(err.message),
  })

  const updateMutation = trpc.invoice.update.useMutation({
    onSuccess: () => {
      toast.success('Invoice updated')
      onDone()
    },
    onError: (err) => toast.error(err.message),
  })

  const isSaving = createMutation.isPending || updateMutation.isPending

  // Mirrors the server's arithmetic so the preview cannot disagree with
  // what gets stored: cents throughout, rounded once per line.
  const parsedLines = lines.map((l) => ({
    description: l.description.trim(),
    quantity: Number(l.quantity) || 0,
    unitPrice: Math.round((Number(l.unitPrice) || 0) * 100),
  }))
  const subtotal = parsedLines.reduce(
    (sum, l) => sum + Math.round(l.quantity * l.unitPrice),
    0,
  )
  const rate = taxRate ? Number(taxRate) : 0
  const taxAmount = rate ? Math.round(subtotal * (rate / 100)) : 0
  const total = subtotal + taxAmount

  function updateLine(i: number, patch: Partial<DraftLine>) {
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, ...patch } : l)))
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const payloadLines = parsedLines.filter((l) => l.description)
    if (!payloadLines.length) {
      toast.error('Add at least one line item')
      return
    }

    if (invoiceId) {
      updateMutation.mutate({
        id: invoiceId,
        currency,
        issueDate,
        dueDate: dueDate || null,
        taxRate: taxRate ? Number(taxRate) : null,
        notes: notes.trim() || null,
        lineItems: payloadLines,
      })
    } else {
      if (!brandId) {
        toast.error('Choose a client')
        return
      }
      createMutation.mutate({
        brandId,
        currency,
        issueDate: issueDate || undefined,
        dueDate: dueDate || undefined,
        taxRate: taxRate ? Number(taxRate) : undefined,
        notes: notes.trim() || undefined,
        lineItems: payloadLines,
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[720px] max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {invoiceId ? `Edit ${existing?.reference ?? 'invoice'}` : 'New invoice'}
            </DialogTitle>
            <DialogDescription>
              Saved as a draft. Nothing is visible to the client until you send it.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>
                  Client <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={brandId}
                  onValueChange={setBrandId}
                  disabled={!!invoiceId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a client" />
                  </SelectTrigger>
                  <SelectContent>
                    {(brands ?? []).map((b: { id: string; name: string }) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="inv-issue">Issue date</Label>
                <Input
                  id="inv-issue"
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="inv-due">Due date</Label>
                <Input
                  id="inv-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="inv-tax">Tax %</Label>
                <Input
                  id="inv-tax"
                  type="number"
                  min={0}
                  max={100}
                  step={0.01}
                  placeholder="e.g. 14"
                  value={taxRate}
                  onChange={(e) => setTaxRate(e.target.value)}
                />
              </div>
            </div>

            {/* Line items */}
            <div className="space-y-2">
              <Label>Line items</Label>
              <div className="space-y-2">
                {lines.map((line, i) => (
                  <div key={i} className="grid grid-cols-[1fr_80px_110px_36px] gap-2">
                    <Input
                      placeholder="Description"
                      value={line.description}
                      onChange={(e) => updateLine(i, { description: e.target.value })}
                    />
                    <Input
                      type="number"
                      min={0}
                      step={0.25}
                      placeholder="Qty"
                      value={line.quantity}
                      onChange={(e) => updateLine(i, { quantity: e.target.value })}
                    />
                    <Input
                      type="number"
                      min={0}
                      step={0.01}
                      placeholder="Unit price"
                      value={line.unitPrice}
                      onChange={(e) => updateLine(i, { unitPrice: e.target.value })}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() =>
                        setLines((prev) =>
                          prev.length === 1
                            ? [{ ...EMPTY_LINE }]
                            : prev.filter((_, idx) => idx !== i),
                        )
                      }
                    >
                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLines((prev) => [...prev, { ...EMPTY_LINE }])}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add line
              </Button>
            </div>

            {/* Totals */}
            <div className="rounded-lg border p-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatMoney(subtotal, currency)}</span>
              </div>
              {rate > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax ({rate}%)</span>
                  <span>{formatMoney(taxAmount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-1 font-semibold">
                <span>Total</span>
                <span>{formatMoney(total, currency)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="inv-notes">Notes</Label>
              <Textarea
                id="inv-notes"
                rows={2}
                className="resize-none"
                placeholder="Payment terms, bank details, thank-you note…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {invoiceId ? 'Save draft' : 'Create draft'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
