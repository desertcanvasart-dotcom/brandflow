'use client'

import { useState } from 'react'
import { Bot, ChevronDown, Clapperboard } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { hasProductionBrief, readContentBrief } from '@/lib/content/agent-metadata'

/**
 * Read-only "Production brief" for whoever shoots the footage or makes the
 * graphic: the media brief, shot list and notes an agent proposed with the
 * post (content_items.metadata). Collapsed by default so it never pushes the
 * copy out of view. Renders nothing when the item carries no brief.
 */
export function ProductionBrief({ metadata }: { metadata: unknown }) {
  const [open, setOpen] = useState(false)
  const brief = readContentBrief(metadata)
  if (!hasProductionBrief(brief)) return null

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-md border bg-muted/30">
      <CollapsibleTrigger className="flex w-full items-center gap-2 px-3 py-2 text-left">
        <Clapperboard className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span className="text-xs font-medium">Production brief</span>
        {brief.isAgent && (
          <Badge
            variant="secondary"
            className="text-[10px] px-1.5 py-0 h-5 gap-1 bg-indigo-50 text-indigo-700 border-indigo-200"
          >
            <Bot className="h-3 w-3" />
            Agent
          </Badge>
        )}
        {brief.batchLabel && (
          <span className="text-[10px] text-muted-foreground truncate">{brief.batchLabel}</span>
        )}
        <ChevronDown
          className={cn('ml-auto h-3.5 w-3.5 text-muted-foreground transition-transform', open && 'rotate-180')}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="space-y-3 border-t px-3 py-3 text-xs">
          {brief.mediaBrief && (
            <section>
              <h4 className="mb-1 font-medium text-muted-foreground">Media</h4>
              <p className="whitespace-pre-wrap leading-relaxed">{brief.mediaBrief}</p>
            </section>
          )}
          {brief.shotList.length > 0 && (
            <section>
              <h4 className="mb-1 font-medium text-muted-foreground">Shot list</h4>
              <ol className="list-decimal space-y-0.5 pl-4 leading-relaxed">
                {brief.shotList.map((shot, i) => (
                  <li key={i}>{shot}</li>
                ))}
              </ol>
            </section>
          )}
          {brief.notes && (
            <section>
              <h4 className="mb-1 font-medium text-muted-foreground">Notes</h4>
              <p className="whitespace-pre-wrap leading-relaxed">{brief.notes}</p>
            </section>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}
