"use client";

import { useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { resolveAddView } from "./add-method.lib";

/** Where focus lands after each change of view; the page also returns to the top. */
const FOCUS_TARGET = {
  ai: "ai-stage-title",
  url: "url-stage-title",
  manual: "add-product-title",
} as const;

/**
 * The view on /products/add: the form, or the AI or product-link screen over
 * it. The URL holds the method, through the History API (next/navigation stays
 * in sync with no server round trip), so the back button and a reload behave.
 */
export function useAddMethod(aiEnabled: boolean) {
  const view = resolveAddView(useSearchParams().get("method"), aiEnabled);

  const previous = useRef(view);
  useEffect(() => {
    const from = previous.current;
    previous.current = view;
    if (from === view) return;
    window.scrollTo(0, 0);
    document.getElementById(FOCUS_TARGET[view])?.focus({ preventScroll: true });
  }, [view]);

  const pick = useCallback((method: "ai" | "manual") => {
    window.history.pushState(null, "", method === "manual" ? window.location.pathname : `?method=${method}`);
  }, []);

  return { view, pick };
}
