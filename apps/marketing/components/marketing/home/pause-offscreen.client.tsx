"use client";

import * as React from "react";

/** Starts each loop a little before it scrolls in, so nobody sees it standing still. */
const MARGIN = "100px";

/**
 * Rests the home page's loops while they are off screen: about 50 of them
 * running at once made phones slow to answer a tap. It sets `data-offscreen` on
 * every `[data-loops]` box, and marketing.css pauses what is inside; each loop
 * goes on from where it stopped. Without JavaScript they simply keep running.
 * A new looping mock-up needs `data-loops` on its box.
 */
export function PauseOffscreen() {
  React.useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.target.toggleAttribute("data-offscreen", !entry.isIntersecting)),
      { rootMargin: MARGIN },
    );
    document.querySelectorAll("[data-loops]").forEach((box) => observer.observe(box));
    return () => observer.disconnect();
  }, []);
  return null;
}
