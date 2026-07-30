'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

interface Box {
  top: number
  left: number
  width: number
  height: number
}

const PADDING = 4

/**
 * Draws a ring around the element a message is talking about.
 *
 * Targets are matched on a `data-walkthrough` attribute rather than a CSS
 * selector so the link lives in the component that owns the element, and
 * moves with it. A target that no longer exists simply does not highlight,
 * and says so in development rather than failing silently forever.
 */
export function WalkthroughHighlight({ target }: { target: string | null }) {
  const [box, setBox] = useState<Box | null>(null)

  useEffect(() => {
    if (!target) {
      setBox(null)
      return
    }

    const element = document.querySelector<HTMLElement>(
      `[data-walkthrough="${CSS.escape(target)}"]`
    )

    if (!element) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn(
          `[walkthrough] nothing on this page is tagged data-walkthrough="${target}"`
        )
      }
      setBox(null)
      return
    }

    const update = () => {
      const rect = element.getBoundingClientRect()
      setBox({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      })
    }

    update()
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })

    // The ring is positioned in viewport coordinates, so it has to follow
    // scrolling, resizing and any layout change to the element itself.
    const observer = new ResizeObserver(update)
    observer.observe(element)
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)

    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [target])

  if (!box || typeof document === 'undefined') return null

  return createPortal(
    <div
      aria-hidden
      // z-30 keeps the ring under the panel (z-40): a full-width target
      // would otherwise paint its right edge across the panel.
      className="pointer-events-none fixed z-30 rounded-lg ring-2 ring-primary/70 transition-all duration-200"
      style={{
        top: box.top - PADDING,
        left: box.left - PADDING,
        width: box.width + PADDING * 2,
        height: box.height + PADDING * 2,
      }}
    />,
    document.body
  )
}
