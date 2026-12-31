'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  CheckCircle,
  XCircle,
  MessageSquare,
  FileText,
  ExternalLink,
  Download,
  MapPin,
} from 'lucide-react'
import {
  DeliverableAnnotator,
  annotatableImageUrl,
} from '@/components/annotations/deliverable-annotator'
import { trpc } from '@/trpc/client'
import { toast } from 'sonner'
import { formatRelative } from '@/lib/utils'
import { TASK_STATUS_LABELS, PLATFORM_LABELS } from '@/lib/constants'
import type { ContentPlatform } from '@/types/enums'

export function PortalContentQueue({ brandId }: { brandId: string }) {
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [action, setAction] = useState<'approve' | 'changes' | null>(null)
  const [comment, setComment] = useState('')
  const [annotating, setAnnotating] = useState<{
    id: string
    imageUrl: string
    version: number
    label: string
  } | null>(null)

  const utils = trpc.useUtils()
  const { data: tasks, isLoading } = trpc.portal.getContentQueue.useQuery({ brandId })

  const approveMutation = trpc.portal.approve.useMutation({
    onSuccess: () => {
      utils.portal.getContentQueue.invalidate({ brandId })
      toast.success('Content approved')
      closeDialog()
    },
    onError: (err) => toast.error(err.message),
  })

  const requestChangesMutation = trpc.portal.requestChanges.useMutation({
    onSuccess: () => {
      utils.portal.getContentQueue.invalidate({ brandId })
      toast.success('Changes requested')
      closeDialog()
    },
    onError: (err) => toast.error(err.message),
  })

  function openApprove(taskId: string) {
    setSelectedTaskId(taskId)
    setAction('approve')
    setComment('')
  }

  function openRequestChanges(taskId: string) {
    setSelectedTaskId(taskId)
    setAction('changes')
    setComment('')
  }

  function closeDialog() {
    setSelectedTaskId(null)
    setAction(null)
    setComment('')
  }

  function handleSubmit() {
    if (!selectedTaskId) return
    if (action === 'approve') {
      approveMutation.mutate({ taskId: selectedTaskId, comment: comment || undefined })
    } else if (action === 'changes') {
      if (!comment.trim()) {
        toast.error('Please describe what changes are needed')
        return
      }
      requestChangesMutation.mutate({ taskId: selectedTaskId, comment })
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse">
            <CardContent className="p-4">
              <div className="h-5 w-48 rounded bg-muted" />
              <div className="mt-3 h-4 w-full rounded bg-muted" />
              <div className="mt-2 h-4 w-2/3 rounded bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (!tasks || tasks.length === 0) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-dashed p-12">
        <div className="text-center">
          <FileText className="mx-auto h-10 w-10 text-muted-foreground" />
          <h3 className="mt-4 text-lg font-medium">Nothing awaiting review</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            You&apos;ll see content and designs here when your agency submits them for your
            approval.
          </p>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-4">
        {tasks.map((task) => {
          const contentItems = task.content_items
          const hasContent = contentItems.length > 0
          const deliverables = task.deliverables ?? []
          return (
            <Card key={task.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{task.title}</CardTitle>
                  <Badge variant="secondary">
                    {TASK_STATUS_LABELS[task.status as keyof typeof TASK_STATUS_LABELS] ?? task.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {contentItems.map((contentItem) => (
                  <div key={contentItem.id} className="space-y-3 [&+&]:mt-4">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      {contentItem.platform && (
                        <Badge variant="outline">
                          {PLATFORM_LABELS[contentItem.platform as ContentPlatform] ?? contentItem.platform}
                        </Badge>
                      )}
                      <span>Updated {formatRelative(task.updated_at)}</span>
                    </div>
                    {(contentItem.text || contentItem.hashtags.length > 0) && (
                      <div className="rounded-md bg-muted/50 p-3 text-sm whitespace-pre-wrap">
                        {contentItem.text}
                        {contentItem.hashtags.length > 0 && (
                          <p className="mt-2 text-muted-foreground">
                            {contentItem.hashtags.map((t) => (t.startsWith('#') ? t : `#${t}`)).join(' ')}
                          </p>
                        )}
                      </div>
                    )}
                    {contentItem.mediaUrls.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {contentItem.mediaUrls.map((url, i) => (
                          <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                            {/\.(mp4|mov|webm)(\?|$)/i.test(url) ? (
                              <video src={url} className="h-40 rounded-md border bg-muted" muted />
                            ) : (
                              <Image
                                src={url}
                                alt={`Media ${i + 1} for ${task.title}`}
                                width={0}
                                height={0}
                                unoptimized
                                className="h-40 w-auto rounded-md border bg-muted object-contain"
                              />
                            )}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {task.description && !hasContent && (
                  <p className="text-sm text-muted-foreground">{task.description}</p>
                )}

                {/* Deliverables under review — designs, mockups, documents */}
                {deliverables.length > 0 && (
                  <div className={hasContent || task.description ? 'mt-4 space-y-2' : 'space-y-2'}>
                    {deliverables.map((d) => {
                      const meta = (d.metadata ?? {}) as Record<string, string | null>
                      const link = meta.figma_url || d.file_url
                      const label = d.file_name || meta.figma_file_name || 'Untitled'
                      const thumb = meta.figma_thumbnail_url
                      const annotatable = annotatableImageUrl(d.file_url, d.metadata)

                      return (
                        <div key={d.id} className="rounded-lg border overflow-hidden">
                          {thumb && (
                            <a
                              href={link ?? undefined}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block bg-muted"
                            >
                              <Image
                                src={thumb}
                                alt={label}
                                width={0}
                                height={0}
                                unoptimized
                                className="w-full h-auto max-h-72 object-contain"
                              />
                            </a>
                          )}
                          <div className="flex items-center justify-between gap-3 p-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">{label}</p>
                              <div className="mt-1 flex items-center gap-2">
                                <Badge variant="outline" className="text-[10px] capitalize">
                                  {d.type}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  v{d.version}
                                </span>
                              </div>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {annotatable && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    setAnnotating({
                                      id: d.id,
                                      imageUrl: annotatable,
                                      version: d.version,
                                      label,
                                    })
                                  }
                                >
                                  <MapPin className="mr-2 h-4 w-4" />
                                  Comment
                                </Button>
                              )}
                              {link && (
                                <Button variant="outline" size="sm" asChild>
                                  <a href={link} target="_blank" rel="noopener noreferrer">
                                    {meta.figma_url ? (
                                      <>
                                        <ExternalLink className="mr-2 h-4 w-4" />
                                        Open
                                      </>
                                    ) : (
                                      <>
                                        <Download className="mr-2 h-4 w-4" />
                                        View
                                      </>
                                    )}
                                  </a>
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
                <div className="mt-4 flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => openApprove(task.id)}
                  >
                    <CheckCircle className="mr-2 h-4 w-4" />
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openRequestChanges(task.id)}
                  >
                    <XCircle className="mr-2 h-4 w-4" />
                    Request Changes
                  </Button>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Pin-on-image feedback — the consolidated revision round */}
      <Dialog open={!!annotating} onOpenChange={(open) => !open && setAnnotating(null)}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>{annotating?.label}</DialogTitle>
            <DialogDescription>
              Click the design to drop a pin where you want a change, then write your comment.
              Your agency sees these against the exact spot.
            </DialogDescription>
          </DialogHeader>
          {annotating && (
            <DeliverableAnnotator
              deliverableId={annotating.id}
              imageUrl={annotating.imageUrl}
              version={annotating.version}
              canResolve={false}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!action} onOpenChange={(open) => !open && closeDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {action === 'approve' ? 'Approve Content' : 'Request Changes'}
            </DialogTitle>
            <DialogDescription>
              {action === 'approve'
                ? 'Optionally leave a comment with your approval.'
                : 'Describe what changes you would like made.'}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder={
              action === 'approve'
                ? 'Great work! (optional)'
                : 'Please describe the changes needed...'
            }
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={approveMutation.isPending || requestChangesMutation.isPending}
            >
              {action === 'approve' ? (
                <>
                  <CheckCircle className="mr-2 h-4 w-4" />
                  Approve
                </>
              ) : (
                <>
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Submit Feedback
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
