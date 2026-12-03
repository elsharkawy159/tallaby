"use client";

import { useRef } from "react";

/**
 * Puts the keyboard back where it was when a dialog opened from state closes.
 * Radix does it only for a dialog with its own trigger. `remember` in the
 * click that opens it, `restore` when it closes.
 */
export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null);
  return {
    remember: () => {
      opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    },
    restore: () => {
      const target = opener.current;
      // After the dialog has let go of the focus.
      setTimeout(() => target?.isConnected && target.focus(), 50);
    },
  };
}
