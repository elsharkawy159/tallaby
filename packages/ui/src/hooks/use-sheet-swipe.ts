"use client"

import * as React from "react"

import { attachSheetSwipe } from "@workspace/ui/lib/sheet-swipe"

function assignRef<T>(ref: React.Ref<T> | undefined, node: T | null) {
  if (typeof ref === "function") ref(node)
  else if (ref) ref.current = node
}

/**
 * The ref for a dialog's or sheet's content element: whenever it sits on the
 * bottom edge of the screen, pulling it down closes it. `ref` is the caller's own.
 * `onClose` is for a sheet that isn't a Radix layer, where Escape does nothing.
 */
export function useSheetSwipe<T extends HTMLElement>(ref?: React.Ref<T>, onClose?: () => void) {
  const close = React.useRef(onClose)
  React.useEffect(() => {
    close.current = onClose
  })
  const custom = Boolean(onClose)
  const detach = React.useRef<(() => void) | null>(null)
  return React.useCallback(
    (node: T | null) => {
      detach.current?.()
      detach.current = node ? attachSheetSwipe(node, custom ? () => close.current?.() : undefined) : null
      assignRef(ref, node)
    },
    [ref, custom]
  )
}
