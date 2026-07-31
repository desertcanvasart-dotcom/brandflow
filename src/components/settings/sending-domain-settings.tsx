'use client'

import { useState } from 'react'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { AtSign, Copy, Loader2, RefreshCw, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react'

/** Shape Resend returns for each record the tenant must publish. */
interface DnsRecord {
  record: string
  name: string
  value: string
  type: string
  ttl?: string
  priority?: number
  status?: string
}

function relativeTime(iso: string | null): string {
  if (!iso) return 'never'
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

export function SendingDomainSettings() {
  const utils = trpc.useUtils()
  const { data: config, isLoading } = trpc.settings.getSendingDomain.useQuery()

  const [domain, setDomain] = useState('')
  const [localPart, setLocalPart] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)

  const addMutation = trpc.settings.addSendingDomain.useMutation({
    onSuccess: () => {
      setDomain('')
      toast.success('Domain added. Publish the records below, then check.')
      utils.settings.getSendingDomain.invalidate()
    },
    onError: (err) => toast.error(err.message),
  })

  const verifyMutation = trpc.settings.verifySendingDomain.useMutation({
    onSuccess: (data) => {
      if (data?.status === 'verified') toast.success('Domain verified. Your mail now sends from it.')
      else toast.info('Not verified yet. DNS changes can take a few hours to appear.')
      utils.settings.getSendingDomain.invalidate()
    },
    onError: (err) => toast.error(err.message),
  })

  const identityMutation = trpc.settings.updateSendingIdentity.useMutation({
    onSuccess: () => {
      toast.success('Sender updated')
      utils.settings.getSendingDomain.invalidate()
    },
    onError: (err) => toast.error(err.message),
  })

  const removeMutation = trpc.settings.removeSendingDomain.useMutation({
    onSuccess: () => {
      setConfirmRemove(false)
      toast.success('Domain removed. Mail sends from Agency Beats again.')
      utils.settings.getSendingDomain.invalidate()
    },
    onError: (err) => toast.error(err.message),
  })

  function copy(value: string) {
    navigator.clipboard.writeText(value)
    toast.success('Copied')
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-10">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    )
  }

  // ── No domain configured ──────────────────────────────────────
  if (!config) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AtSign className="h-5 w-5" />
            Sending domain
          </CardTitle>
          <CardDescription>
            Your mail currently sends from <strong>Agency Beats</strong>. Add your own domain to
            send invitations, invoices and notifications from your agency instead. Until a domain
            is verified, nothing changes.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              addMutation.mutate({ domain: domain.trim() })
            }}
          >
            <Input
              placeholder="acme.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              disabled={addMutation.isPending}
            />
            <Button type="submit" disabled={!domain.trim() || addMutation.isPending}>
              {addMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Add domain
            </Button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">
            You will need access to this domain&apos;s DNS to finish setup.
          </p>
        </CardContent>
      </Card>
    )
  }

  const records = (config.dns_records ?? []) as unknown as DnsRecord[]
  const isVerified = config.status === 'verified'
  const isFailed = config.status === 'failed' || config.status === 'temporary_failure'

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AtSign className="h-5 w-5" />
            {config.domain}
            {isVerified ? (
              <Badge variant="default" className="ml-1">
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Verified
              </Badge>
            ) : isFailed ? (
              <Badge variant="destructive" className="ml-1">
                <AlertTriangle className="mr-1 h-3 w-3" />
                Failed
              </Badge>
            ) : (
              <Badge variant="secondary" className="ml-1">
                Pending
              </Badge>
            )}
          </CardTitle>
          <CardDescription>
            {isVerified ? (
              <>
                Mail sends from <strong>{config.fromAddress}</strong>.
              </>
            ) : isFailed ? (
              <>
                Verification did not pass. The records marked below are the ones still missing or
                wrong at your DNS provider — correct those and check again. Meanwhile mail keeps
                sending from Agency Beats, so nothing is interrupted.
              </>
            ) : (
              <>
                Add the records below to your DNS, then check. Until this domain verifies, mail
                keeps sending from Agency Beats — nothing is interrupted.
              </>
            )}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {!isVerified && records.length > 0 && (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {/* Status leads: the table scrolls sideways in a narrow
                        card, and "which record is wrong" is the one thing that
                        must never be the part scrolled out of view. */}
                    <TableHead>Status</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Value</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.map((r, i) => (
                    <TableRow key={`${r.name}-${i}`}>
                      <TableCell>
                        {/* Per-record status is the only thing that tells a
                            tenant which record to go and fix. */}
                        <Badge
                          variant={
                            r.status === 'verified'
                              ? 'default'
                              : r.status === 'failed'
                                ? 'destructive'
                                : 'secondary'
                          }
                          className="whitespace-nowrap text-[10px]"
                        >
                          {r.status ?? 'pending'}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs">
                        {r.type}
                        {r.priority !== undefined && (
                          <span className="ml-1 text-muted-foreground">(prio {r.priority})</span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs break-all">{r.name}</TableCell>
                      <TableCell className="max-w-xs font-mono text-xs break-all">{r.value}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => copy(r.value)}>
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          <div className="flex items-center gap-2">
            {!isVerified && (
              <Button
                onClick={() => verifyMutation.mutate()}
                disabled={verifyMutation.isPending}
              >
                {verifyMutation.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" />
                )}
                Check now
              </Button>
            )}
            <Button variant="outline" onClick={() => setConfirmRemove(true)}>
              <Trash2 className="mr-2 h-4 w-4" />
              Remove
            </Button>
            <span className="ml-auto text-xs text-muted-foreground">
              Last checked {relativeTime(config.last_checked_at)}
            </span>
          </div>

          {!isVerified && (
            <p className="text-xs text-muted-foreground">
              DNS changes can take anywhere from a few minutes to a few hours to become visible.
              Checking more often will not make it faster.
            </p>
          )}
        </CardContent>
      </Card>

      {isVerified && (
        <Card>
          <CardHeader>
            <CardTitle>Sender</CardTitle>
            <CardDescription>
              What recipients see in the From line. Changing these does not require verifying the
              domain again.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault()
                identityMutation.mutate({
                  localPart: (localPart || config.from_local_part).trim(),
                  displayName: (displayName || config.from_display_name || '').trim() || null,
                })
              }}
            >
              {/* Deliberately single column. Two columns keys off viewport
                  width, but the constraint here is the card's width — and a
                  long domain beside the input leaves it unusably narrow. */}
              <div className="grid gap-4">
                <div className="space-y-2">
                  <Label htmlFor="local-part">Mailbox</Label>
                  <div className="flex items-center gap-1">
                    {/* min-w-0 so the input can shrink rather than being
                        squeezed to nothing by the nowrap domain beside it. */}
                    <Input
                      id="local-part"
                      className="min-w-0 flex-1"
                      value={localPart || config.from_local_part}
                      onChange={(e) => setLocalPart(e.target.value)}
                      placeholder="noreply"
                    />
                    <span className="truncate text-sm text-muted-foreground">
                      @{config.domain}
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="display-name">Display name</Label>
                  <Input
                    id="display-name"
                    value={displayName || config.from_display_name || ''}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Acme Agency"
                  />
                </div>
              </div>
              <Button type="submit" disabled={identityMutation.isPending}>
                {identityMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {config.domain}?</AlertDialogTitle>
            <AlertDialogDescription>
              Mail will send from Agency Beats again. Nothing stops working, and you can add the
              domain back later — but it will need verifying from scratch.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => removeMutation.mutate()}
              disabled={removeMutation.isPending}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
