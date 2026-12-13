"use client";

import { useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { resolveAddView, type AddView } from "./add-method.lib";

/** Where focus lands after each change of view; the page also returns to the top. */
const FOCUS_TARGET = {
  url: "url-stage-title",
  manual: "add-product-title",
} as const;

/**
 * The view on /products/add: the form, the AI chat open over it, or the
 * product-link screen. The URL holds the method, through the History API
 * (next/navigation stays in sync with no server round trip), so the back
 * button closes the chat and a reload keeps it open.
 */
export function useAddMethod(aiEnabled: boolean) {
  const view = resolveAddView(useSearchParams().get("method"), aiEnabled);

  const previous = useRef(view);
  useEffect(() => {
    const from = previous.current;
    previous.current = view;
    // The chat opens over the form, which stays where it is; the dialog moves the focus itself.
    if (from === view || from === "ai" || view === "ai") return;
    window.scrollTo(0, 0);
    document.getElementById(FOCUS_TARGET[view])?.focus({ preventScroll: true });
  }, [view]);

  const pick = useCallback((method: AddView) => {
    if (method === "manual") window.history.replaceState(null, "", window.location.pathname);
    else window.history.pushState(null, "", `?method=${method}`);
  }, []);

  return { view, pick };
}
