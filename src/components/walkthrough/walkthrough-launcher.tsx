'use client'

import { Compass } from 'lucide-react'
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar'
import { useWalkthrough } from '@/hooks/use-walkthrough'

/**
 * Sidebar entry point. The walkthrough is meant to be re-runnable, so this
 * stays available permanently rather than only during onboarding.
 */
export function WalkthroughLauncher() {
  const { start, completed, sections, hydrated } = useWalkthrough()
  const remaining = sections.length - completed.length

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton onClick={start}>
          <Compass className="h-4 w-4" />
          <span>Walkthrough</span>
          {hydrated && completed.length > 0 && remaining > 0 && (
            <span className="ml-auto text-xs text-muted-foreground">
              {remaining} left
            </span>
          )}
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
