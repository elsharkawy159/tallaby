"use client"

import { useEffect, useState, useSyncExternalStore } from "react"

/** Matches the dialog's own `max-[640px]` classes. */
const PHONE_QUERY = "(max-width: 640px)"
/** More than this many CSS pixels hidden below the visible area means the on-screen keyboard is up. */
const KEYBOARD_MIN_PX = 120

function subscribePhone (onChange: () => void) {
  const query = window.matchMedia(PHONE_QUERY)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

export type PhoneViewport = {
  /** The visible area's top and height, in CSS pixels: what is left above the keyboard. */
  top: number
  height: number
  keyboard: boolean
}

/**
 * Phones: the part of the screen the visitor really sees. iOS Safari and Chrome on Android
 * shrink only the visual viewport when the keyboard opens (`dvh` and `position: fixed` keep the
 * full height), so a fixed sheet sized from this stays fully above the keyboard. Null on wider
 * screens, while inactive, and before the first measure.
 */
export function usePhoneViewport (active: boolean): PhoneViewport | null {
  const phone = useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE_QUERY).matches, () => false)
  const [box, setBox] = useState<PhoneViewport | null>(null)
  const watching = active && phone

  useEffect(() => {
    const viewport = window.visualViewport
    if (!watching || !viewport) return
    let frame = 0
    const measure = () => {
      const top = Math.round(viewport.offsetTop)
      const height = Math.round(viewport.height)
      // The layout viewport (clientHeight) keeps its height while the keyboard is up.
      const keyboard = document.documentElement.clientHeight - height > KEYBOARD_MIN_PX
      setBox((prev) => (prev && prev.top === top && prev.height === height && prev.keyboard === keyboard ? prev : { top, height, keyboard }))
    }
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    measure()
    viewport.addEventListener("resize", update)
    viewport.addEventListener("scroll", update)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener("resize", update)
      viewport.removeEventListener("scroll", update)
    }
  }, [watching])

  if (!watching) return null
  // Before the first measure (or with no visualViewport): the whole screen.
  return box ?? { top: 0, height: 0, keyboard: false }
}
