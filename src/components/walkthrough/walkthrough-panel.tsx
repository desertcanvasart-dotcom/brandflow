'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crosshair,
  Lightbulb,
  List,
  RotateCcw,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { walkthroughIcon } from '@/lib/walkthrough/icons'
import { useWalkthrough } from '@/hooks/use-walkthrough'
import { WalkthroughHighlight } from './walkthrough-highlight'

export function WalkthroughPanel() {
  const {
    hydrated,
    isOpen,
    sections,
    section,
    sectionIndex,
    completed,
    visibleMessages,
    atSectionEnd,
    isFinished,
    canGoBack,
    close,
    restart,
    next,
    back,
    goToSection,
  } = useWalkthrough()

  const [indexOpen, setIndexOpen] = useState(false)
  const [hoveredTarget, setHoveredTarget] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  // Keep the newest message in view as the thread grows.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [visibleMessages.length, section?.id])

  // Close the section index whenever the reader lands somewhere new.
  useEffect(() => setIndexOpen(false), [section?.id])

  // Hovering a message wins, so the reader can point at anything already
  // read; otherwise the newest message that names an element holds the ring.
  const latestTarget = [...visibleMessages].reverse().find((m) => m.target)?.target
  const activeTarget = indexOpen ? null : (hoveredTarget ?? latestTarget ?? null)

  if (!hydrated || !isOpen || !section) return null

  const SectionIcon = walkthroughIcon(section.icon)
  const progress = ((sectionIndex + 1) / sections.length) * 100

  return (
    <>
    <WalkthroughHighlight target={activeTarget} />
    <aside
      role="complementary"
      aria-label="Product walkthrough"
      className="fixed inset-y-0 right-0 z-40 flex w-full flex-col overflow-hidden border-l bg-background text-foreground shadow-2xl sm:w-[400px]"
    >
      <header className="shrink-0 border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <SectionIcon className="h-4 w-4 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{section.title}</p>
            <p className="text-xs text-muted-foreground">
              Section {sectionIndex + 1} of {sections.length}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="All sections"
            aria-expanded={indexOpen}
            onClick={() => setIndexOpen((o) => !o)}
          >
            <List className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Close walkthrough"
            onClick={close}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        <Progress value={progress} className="mt-3 h-1" />
      </header>

      {/* min-h-0 on these scroll areas is load-bearing: a flex-1 child keeps
          its auto min-height otherwise, growing to fit its content and pushing
          the footer off screen instead of scrolling. */}
      {indexOpen ? (
        <ScrollArea className="min-h-0 flex-1">
          <nav className="p-2">
            {sections.map((s, i) => {
              const Icon = walkthroughIcon(s.icon)
              const isCurrent = s.id === section.id
              const isDone = completed.includes(s.id)
              return (
                <button
                  key={s.id}
                  onClick={() => goToSection(s.id)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                    isCurrent ? 'bg-accent' : 'hover:bg-accent/60'
                  )}
                >
                  <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
                    {isDone && !isCurrent ? (
                      <Check className="h-4 w-4 text-primary" />
                    ) : (
                      <Icon
                        className={cn(
                          'h-4 w-4',
                          isCurrent ? 'text-primary' : 'text-muted-foreground'
                        )}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-sm',
                        isCurrent ? 'font-semibold' : 'font-medium'
                      )}
                    >
                      {i + 1}. {s.title}
                    </p>
                    <p className="text-xs text-muted-foreground">{s.summary}</p>
                  </div>
                </button>
              )
            })}
          </nav>
        </ScrollArea>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <div className="space-y-3 p-4">
            {visibleMessages.map((message, i) => (
              <article
                key={`${section.id}-${i}`}
                onMouseEnter={() => setHoveredTarget(message.target ?? null)}
                onMouseLeave={() => setHoveredTarget(null)}
                className={cn(
                  'rounded-xl border bg-card p-4 shadow-sm transition-colors',
                  message.target && 'hover:border-primary/40'
                )}
              >
                <div className="flex items-start gap-2">
                  <h3 className="flex-1 text-sm font-semibold">{message.heading}</h3>
                  {message.target && (
                    <Crosshair
                      aria-hidden
                      className={cn(
                        'mt-0.5 h-3.5 w-3.5 shrink-0 transition-colors',
                        activeTarget === message.target
                          ? 'text-primary'
                          : 'text-muted-foreground/40'
                      )}
                    />
                  )}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {message.body}
                </p>

                {message.points && message.points.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {message.points.map((point) => (
                      <li key={point} className="flex gap-2 text-sm text-muted-foreground">
                        <span
                          aria-hidden
                          className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/50"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {message.tip && (
                  <div className="mt-3 flex gap-2 rounded-lg bg-primary/5 p-3">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <p className="text-xs leading-relaxed">{message.tip}</p>
                  </div>
                )}
              </article>
            ))}

            {isFinished && (
              <div className="rounded-xl border border-dashed p-4 text-center">
                <p className="text-sm font-medium">That is the whole tour</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Reopen it any time from the sidebar, or jump to a single section
                  from the list above.
                </p>
                <Button variant="outline" size="sm" className="mt-3" onClick={restart}>
                  <RotateCcw className="mr-2 h-3.5 w-3.5" />
                  Start over
                </Button>
              </div>
            )}

            <div ref={endRef} />
          </div>
        </ScrollArea>
      )}

      <footer className="flex shrink-0 items-center gap-2 border-t px-4 py-3">
        <Button
          variant="ghost"
          size="sm"
          onClick={back}
          disabled={!canGoBack}
          className="shrink-0"
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Back
        </Button>
        <div className="flex-1" />
        {!isFinished && (
          <Button size="sm" onClick={next}>
            {atSectionEnd ? 'Next section' : 'Continue'}
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        )}
        {isFinished && (
          <Button size="sm" variant="outline" onClick={close}>
            Done
          </Button>
        )}
      </footer>
    </aside>
    </>
  )
}
