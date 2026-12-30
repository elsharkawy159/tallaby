"use client";

import { useEffect } from "react";

/**
 * A template preview is a picture of a store, not a store: links to its own
 * pages (`allowPrefix`) work, so the theme can be browsed, and every other
 * link and form goes nowhere. `locked` (always in production) empties the page
 * if it is ever a tab of its own: the demo belongs in our pages (F-122j).
 */
export function FrameGuard({ allowPrefix, locked }: { allowPrefix: string; locked: boolean }) {
  useEffect(() => {
    if (locked && window.self === window.top) {
      document.documentElement.replaceChildren();
      return;
    }
    const block = (event: Event) => {
      if (event.type === "submit") return event.preventDefault();
      const link = (event.target as HTMLElement | null)?.closest("a");
      if (!link) return;
      if (!isPreviewLink(link, allowPrefix)) return event.preventDefault();
      // Always in this frame: a tab of its own would not open.
      link.removeAttribute("target");
    };
    document.addEventListener("click", block, true);
    document.addEventListener("submit", block, true);
    return () => {
      document.removeEventListener("click", block, true);
      document.removeEventListener("submit", block, true);
    };
  }, [allowPrefix, locked]);
  return null;
}

function isPreviewLink(link: HTMLAnchorElement, prefix: string): boolean {
  const url = new URL(link.href, window.location.href);
  return url.origin === window.location.origin && (url.pathname === prefix || url.pathname.startsWith(`${prefix}/`));
}
