'use client'

import { useRealtimeInvalidation } from '@/hooks/use-realtime'
import { CommandPalette } from '@/components/shared/command-palette'
import { WalkthroughPanel } from '@/components/walkthrough/walkthrough-panel'
import { useWalkthroughStore } from '@/stores/walkthrough-store'
import { cn } from '@/lib/utils'

export function DashboardShell({ children }: { children: React.ReactNode }) {
  useRealtimeInvalidation()
  const walkthroughOpen = useWalkthroughStore((s) => s.isOpen)

  return (
    <>
      {/* The panel is meant to sit beside the page being described, not on top
          of it, so the content gives up the width while it is open. */}
      <div
        className={cn(
          'transition-[padding] duration-200',
          walkthroughOpen && 'sm:pr-[400px]'
        )}
      >
        {children}
      </div>
      <CommandPalette />
      {/* Lives in the layout so the panel survives the navigation it triggers. */}
      <WalkthroughPanel />
    </>
  )
}
