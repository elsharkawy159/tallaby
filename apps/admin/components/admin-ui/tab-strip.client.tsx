"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** The scrolling frame of `UrlTabs`: on a narrow screen it opens with the active tab in view. */
export function TabStrip({ active, children }: { active: string; children: ReactNode }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const strip = nav.current;
    const link = strip?.querySelector('[aria-current="page"]');
    if (!strip || !link) return;
    const frame = strip.getBoundingClientRect();
    const tab = link.getBoundingClientRect();
    if (tab.left < frame.left || tab.right > frame.right) {
      strip.scrollLeft += tab.left - frame.left - (frame.width - tab.width) / 2;
    }
  }, [active]);
  return (
    <nav
      ref={nav}
      className="-mx-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      aria-label="Sections"
    >
      {children}
    </nav>
  );
}
