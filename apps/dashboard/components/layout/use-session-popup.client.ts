"use client";

import { useEffect, useState } from "react";

/**
 * A pop-up that opens by itself while `due`, once per browser session: closing
 * it hides it until the next session. `key` is its sessionStorage key.
 */
export function useSessionPopup(key: string, due: boolean): [open: boolean, onOpenChange: (open: boolean) => void] {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!due) return;
    try {
      if (window.sessionStorage.getItem(key)) return;
    } catch {
      // Storage blocked: still show it, just not remembered.
    }
    setOpen(true);
  }, [key, due]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) return;
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Storage blocked: it may show again on the next page load.
    }
  };

  return [open, onOpenChange];
}
