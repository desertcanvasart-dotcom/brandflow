'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { usePermissions } from '@/hooks/use-permissions'
import { useWalkthroughStore } from '@/stores/walkthrough-store'
import { sectionForRoute, visibleSections } from '@/lib/walkthrough'
import type { WalkthroughSection } from '@/lib/walkthrough/types'

/**
 * Drives the walkthrough panel: resolves which sections this user can see,
 * keeps the cursor inside them, and keeps panel and page pointing at the
 * same thing — the panel moves the app when you advance through it, and
 * follows the app when you navigate yourself.
 */
export function useWalkthrough() {
  const router = useRouter()
  const pathname = usePathname()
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

  /**
   * Overview sections are not tied to a page, so opening one must not yank
   * the reader somewhere else.
   */
  const navigateTo = useCallback(
    (target: WalkthroughSection) => {
      if (target.overview) return
      if (pathname === target.href) return
      router.push(target.href)
    },
    [router, pathname]
  )

  const goToSection = useCallback(
    (id: string) => {
      const target = sections.find((s) => s.id === id)
      if (!target) return
      enterSection(target.id)
      navigateTo(target)
    },
    [sections, enterSection, navigateTo]
  )

  // Follow the app when the reader navigates on their own. Keyed off an
  // actual pathname change rather than off the current section, so opening
  // the panel on a page does not immediately replace what you chose to
  // read — notably the overview, which shares /dashboard with the
  // Dashboard section.
  const lastPath = useRef(pathname)
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    if (!isOpen) return

    const forRoute = sectionForRoute(pathname, sections)
    // Arriving somewhere yourself is a "what is this page" question, not a
    // guided step, so open the whole section rather than making them click
    // through it a message at a time.
    if (forRoute && forRoute.id !== sectionId) {
      enterSection(forRoute.id, forRoute.messages.length)
    }
  }, [pathname, isOpen, sections, sectionId, enterSection])

  const start = useCallback(() => {
    open()
    if (!sections.length) return

    // First run opens on the overview, which explains how the pieces fit
    // before any single page makes sense. After that, open on whatever
    // page they are actually looking at.
    if (!sectionId) {
      enterSection(sections[0].id)
      return
    }

    const forRoute = sectionForRoute(pathname, sections)
    if (forRoute && forRoute.id !== sectionId) {
      enterSection(forRoute.id, forRoute.messages.length)
    }
  }, [open, sections, sectionId, pathname, enterSection])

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
    navigateTo(previous)
  }, [section, revealed, setRevealed, sections, index, enterSection, navigateTo])

  const visibleMessages = section
    ? section.messages.slice(0, Math.min(revealed, section.messages.length))
    : []
  const atSectionEnd = section ? revealed >= section.messages.length : false
  const isLastSection = index === sections.length - 1

  return {
    hydrated,
    isOpen,
    sections,
    section,
    sectionIndex: index,
    completed,
    visibleMessages,
    atSectionEnd,
    isFinished: isLastSection && atSectionEnd,
    canGoBack: index > 0 || revealed > 1,
    start,
    close,
    restart,
    next,
    back,
    goToSection,
  }
}
