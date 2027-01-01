"use client";

import { useEffect, useRef } from "react";

/** For a form that opens in place of its button: the button gets the focus back when the form closes, instead of nobody. */
export function useFocusBack<Element extends HTMLElement>(open: boolean) {
  const back = useRef<Element>(null);
  const was = useRef(open);
  useEffect(() => {
    if (was.current && !open) back.current?.focus({ preventScroll: true });
    was.current = open;
  }, [open]);
  return back;
}
