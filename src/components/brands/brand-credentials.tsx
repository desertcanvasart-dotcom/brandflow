'use client'

import { useState } from 'react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  KeyRound, Plus, Eye, Copy, Trash2, Loader2, ExternalLink, ShieldAlert,
} from 'lucide-react'

const CATEGORIES = [
  { value: 'hosting', label: 'Hosting' },
  { value: 'domain', label: 'Domain / Registrar' },
  { value: 'analytics', label: 'Analytics' },
  { value: 'social', label: 'Social' },
  { value: 'email', label: 'Email' },
  { value: 'cms', label: 'CMS' },
  { value: 'advertising', label: 'Advertising' },
  { value: 'other', label: 'Other' },
] as const

function relative(iso: string | null): string {
  if (!iso) return 'never'
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.round(hrs / 24)}d ago`
}

/**
 * Client access credentials for one brand.
 *
 * Secrets are never in the list payload — the server returns everything
 * except the ciphertext, and revealing fetches one credential deliberately.
 * A revealed secret is held in local state only, and clearing it on close
 * means walking away from the page does not leave a password on screen.
 */
export function BrandCredentials({ brandId }: { brandId: string }) {
  const utils = trpc.useUtils()
  const { data: config } = trpc.credential.isConfigured.useQuery()
  const { data: credentials, isLoading } = trpc.credential.list.useQuery({ brandId })

  const [addOpen, setAddOpen] = useState(false)
  const [revealed, setRevealed] = useState<Record<string, string>>({})
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const [form, setForm] = useState({
    label: '', category: 'other', username: '', secret: '', url: '', notes: '',
  })

  const create = trpc.credential.create.useMutation({
    onSuccess: () => {
      toast.success('Credential saved')
      setAddOpen(false)
      setForm({ label: '', category: 'other', username: '', secret: '', url: '', notes: '' })
      utils.credential.list.invalidate({ brandId })
    },
    onError: (e) => toast.error(e.message),
  })

  const reveal = trpc.credential.reveal.useMutation({
    onSuccess: (data, vars) => {
      setRevealed((r) => ({ ...r, [vars.id]: data.secret }))
      utils.credential.list.invalidate({ brandId })
    },
    onError: (e) => toast.error(e.message),
  })

  const remove = trpc.credential.delete.useMutation({
    onSuccess: () => {
      toast.success('Credential deleted')
      setDeleteId(null)
      utils.credential.list.invalidate({ brandId })
    },
    onError: (e) => toast.error(e.message),
  })

  if (config && !config.configured) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldAlert className="h-4 w-4" />
            Credential storage is not set up
          </CardTitle>
          <CardDescription>
            This deployment has no <code>CREDENTIALS_ENCRYPTION_KEY</code>, so credentials
            cannot be encrypted and are not accepted. Set one in the environment to enable it.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const items = credentials ?? []

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Access Credentials</h3>
          <p className="text-sm text-muted-foreground">
            Logins this client has handed over — hosting, registrar, analytics. Encrypted at
            rest, visible to managers and admins, and every reveal is recorded in the audit log.
          </p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-2 h-4 w-4" />
              Add credential
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add credential</DialogTitle>
              <DialogDescription>
                Stored encrypted. Anyone who can reveal it is recorded doing so.
              </DialogDescription>
            </DialogHeader>
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault()
                create.mutate({
                  brandId,
                  label: form.label,
                  category: form.category as (typeof CATEGORIES)[number]['value'],
                  username: form.username || undefined,
                  secret: form.secret,
                  url: form.url || undefined,
                  notes: form.notes || undefined,
                })
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cred-label" className="text-xs">Label</Label>
                  <Input
                    id="cred-label" className="h-8 text-sm" placeholder="cPanel — main site"
                    value={form.label}
                    onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Category</Label>
                  <Select
                    value={form.category}
                    onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
                  >
                    <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cred-user" className="text-xs">Username</Label>
                  <Input
                    id="cred-user" className="h-8 text-sm"
                    value={form.username}
                    onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="cred-secret" className="text-xs">Password / key</Label>
                  <Input
                    id="cred-secret" type="password" className="h-8 text-sm"
                    value={form.secret}
                    onChange={(e) => setForm((f) => ({ ...f, secret: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cred-url" className="text-xs">URL</Label>
                <Input
                  id="cred-url" className="h-8 text-sm" placeholder="https://…"
                  value={form.url}
                  onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cred-notes" className="text-xs">Notes</Label>
                <Textarea
                  id="cred-notes" className="text-sm" rows={2}
                  placeholder="2FA on the client's phone, recovery email, etc."
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>
              <Button type="submit" size="sm" className="w-full" disabled={create.isPending}>
                {create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save credential
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <Card><CardContent className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent></Card>
      ) : items.length === 0 ? (
        <div className="flex items-center justify-center rounded-lg border border-dashed p-10">
          <div className="text-center">
            <KeyRound className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-2 text-sm text-muted-foreground">
              No credentials for this brand yet.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((c) => (
            <Card key={c.id}>
              <CardContent className="flex items-start gap-4 p-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{c.label}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {CATEGORIES.find((x) => x.value === c.category)?.label ?? c.category}
                    </Badge>
                  </div>
                  {c.username && (
                    <p className="font-mono text-xs text-muted-foreground">{c.username}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <code className="rounded bg-muted px-2 py-0.5 font-mono text-xs">
                      {revealed[c.id] ?? '••••••••••••'}
                    </code>
                    {revealed[c.id] ? (
                      <Button
                        variant="ghost" size="icon" className="h-6 w-6"
                        onClick={() => {
                          navigator.clipboard.writeText(revealed[c.id])
                          toast.success('Copied')
                        }}
                      >
                        <Copy className="h-3 w-3" />
                      </Button>
                    ) : (
                      <Button
                        variant="ghost" size="sm" className="h-6 text-xs"
                        onClick={() => reveal.mutate({ id: c.id })}
                        disabled={reveal.isPending}
                      >
                        <Eye className="mr-1 h-3 w-3" />
                        Reveal
                      </Button>
                    )}
                  </div>
                  {c.notes && <p className="text-xs text-muted-foreground">{c.notes}</p>}
                  <p className="text-[11px] text-muted-foreground">
                    Last revealed {relative(c.last_viewed_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {c.url && (
                    <Button variant="ghost" size="icon" asChild>
                      <a href={c.url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" onClick={() => setDeleteId(c.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteId} onOpenChange={(o) => !o && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this credential?</AlertDialogTitle>
            <AlertDialogDescription>
              The stored secret is removed permanently. If the client still uses this login,
              make sure someone else has it first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && remove.mutate({ id: deleteId })}
              disabled={remove.isPending}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
