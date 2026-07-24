'use client'

import { useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { trpc } from '@/trpc/client'
import { AnnotationOverlay } from './annotation-overlay'
import { AnnotationSidebar } from './annotation-sidebar'
import { useAnnotationStore } from '@/stores/annotation-store'

interface DeliverableAnnotatorProps {
  deliverableId: string
  /** Image the pins are placed on — a Figma thumbnail or an uploaded image. */
  imageUrl: string
  version?: number
  /** False in the client portal: resolving is agency-side triage. */
  canResolve?: boolean
}

/**
 * Pin-on-image review for one deliverable: the canvas plus its comment list.
 *
 * Used from both sides of the review — the agency's Deliverable tab and the
 * client portal — because annotations are the consolidated revision round,
 * not an internal-only note.
 */
export function DeliverableAnnotator({
  deliverableId,
  imageUrl,
  version,
  canResolve = true,
}: DeliverableAnnotatorProps) {
  const { reset } = useAnnotationStore()

  // The store is module-level, so a stale tool or selection would carry over
  // to the next deliverable opened.
  useEffect(() => reset, [deliverableId, reset])

  const { data: annotations, isLoading } = trpc.annotation.list.useQuery({
    deliverableId,
    ...(version !== undefined ? { version } : {}),
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center rounded-lg border p-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <AnnotationOverlay
        deliverableId={deliverableId}
        version={version}
        imageUrl={imageUrl}
        annotations={annotations ?? []}
      />
      <AnnotationSidebar
        deliverableId={deliverableId}
        annotations={annotations ?? []}
        canResolve={canResolve}
      />
    </div>
  )
}

/**
 * The image pins can be placed on, or null when there is nothing to annotate.
 * Figma thumbnail first; otherwise the file itself when it is an image.
 */
export function annotatableImageUrl(
  fileUrl: string | null | undefined,
  metadata: unknown,
): string | null {
  const meta = (metadata ?? {}) as Record<string, unknown>
  const thumb = meta.figma_thumbnail_url
  if (typeof thumb === 'string' && thumb) return thumb
  if (fileUrl && /\.(png|jpe?g|gif|webp|avif|svg)(\?|$)/i.test(fileUrl)) return fileUrl
  return null
}
