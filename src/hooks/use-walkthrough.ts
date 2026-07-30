'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { usePermissions } from '@/hooks/use-permissions'
import { useWalkthroughStore } from '@/stores/walkthrough-store'
import { visibleSections } from '@/lib/walkthrough'

/**
 * Drives the walkthrough panel: resolves which sections this user can see,
 * keeps the cursor inside them, and moves the app to the page being described.
 */
export function useWalkthrough() {
  const router = useRouter()
  const { role } = usePermissions()
  const sections = useMemo(() => visibleSections(role), [role])

  const isOpen = useWalkthroughStore((s) => s.isOpen)
  const sectionId = useWalkthroughStore((s) => s.sectionId)
  const revealed = useWalkthroughStore((s) => s.revealed)
  const completed = useWalkthroughStore((s) => s.completed)
  const open = useWalkthroughStore((s) => s.open)
  const close = useWalkthroughStore((s) => s.close)
  const enterSection = useWalkthroughStore((s) => s.enterSection)
  const setRevealed = useWalkthroughStore((s) => s.setRevealed)
  const markCompleted = useWalkthroughStore((s) => s.markCompleted)
  const reset = useWalkthroughStore((s) => s.reset)

  // Zustand's persisted state arrives after hydration; rendering the panel
  // before then would produce a server/client mismatch.
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => setHydrated(true), [])

  const index = sections.findIndex((s) => s.id === sectionId)
  const section = index >= 0 ? sections[index] : null

  const visibleMessages = section
    ? section.messages.slice(0, Math.min(revealed, section.messages.length))
    : []
  const atSectionEnd = section ? revealed >= section.messages.length : false
  const isLastSection = index === sections.length - 1

  const goToSection = useCallback(
    (id: string) => {
      const target = sections.find((s) => s.id === id)
      if (!target) return
      enterSection(target.id)
      router.push(target.href)
    },
    [sections, enterSection, router]
  )

  const start = useCallback(() => {
    open()
    // Resume where they stopped, unless that section no longer applies to them.
    if (sectionId && sections.some((s) => s.id === sectionId)) return
    if (sections.length > 0) goToSection(sections[0].id)
  }, [open, sectionId, sections, goToSection])

  const restart = useCallback(() => {
    reset()
    if (sections.length > 0) goToSection(sections[0].id)
  }, [reset, sections, goToSection])

  const next = useCallback(() => {
    if (!section) return
    if (revealed < section.messages.length) {
      setRevealed(revealed + 1)
      return
    }
    markCompleted(section.id)
    const following = sections[index + 1]
    if (following) goToSection(following.id)
  }, [section, revealed, setRevealed, markCompleted, sections, index, goToSection])

  const back = useCallback(() => {
    if (!section) return
    if (revealed > 1) {
      setRevealed(revealed - 1)
      return
    }
    const previous = sections[index - 1]
    if (!previous) return
    enterSection(previous.id)
    setRevealed(previous.messages.length)
    router.push(previous.href)
  }, [section, revealed, setRevealed, sections, index, enterSection, router])

  const canGoBack = index > 0 || revealed > 1
  const isFinished = isLastSection && atSectionEnd

  return {
    hydrated,
    isOpen,
    sections,
    section,
    sectionIndex: index,
    completed,
    visibleMessages,
    atSectionEnd,
    isFinished,
    canGoBack,
    start,
    close,
    restart,
    next,
    back,
    goToSection,
  }
}
