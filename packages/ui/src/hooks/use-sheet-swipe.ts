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
  const current = React.useRef<T | null>(null)
  const attached = React.useRef<{ node: T; custom: boolean; detach: () => void } | null>(null)
  return React.useCallback(
    (node: T | null) => {
      current.current = node
      const release = () => {
        attached.current?.detach()
        attached.current = null
      }
      if (!node) {
        // Radix hands the same element over again on every render (null, then the
        // element). Letting go then would drop a pull or a spring-back half way.
        queueMicrotask(() => {
          if (!current.current) release()
        })
      } else if (attached.current?.node !== node || attached.current.custom !== custom) {
        release()
        attached.current = { node, custom, detach: attachSheetSwipe(node, custom ? () => close.current?.() : undefined) }
      }
      assignRef(ref, node)
    },
    [ref, custom]
  )
}
