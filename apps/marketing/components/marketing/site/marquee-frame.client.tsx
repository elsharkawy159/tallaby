"use client";

import * as React from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";

/**
 * Moving rows (marketing.css, `.store-marquee`) with a button that stops them,
 * for touch screens and anyone the motion bothers. They also rest while off
 * screen, so they never slow the rest of the page.
 */
export function MarqueeFrame({ pause, play, className, children }: { pause: string; play: string; className?: string; children: React.ReactNode }) {
  const [paused, setPaused] = React.useState(false);
  const [onScreen, setOnScreen] = React.useState(false);
  const rows = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!rows.current) return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(Boolean(entry?.isIntersecting)));
    observer.observe(rows.current);
    return () => observer.disconnect();
  }, []);
  const Icon = paused ? Play : Pause;
  return (
    <div className="relative">
      <div ref={rows} dir="ltr" data-paused={paused || !onScreen || undefined} className={cn("store-marquee no-scrollbar flex flex-col gap-4 overflow-hidden py-1 md:gap-6", className)}>
        {children}
      </div>
      <div className="mt-3 flex justify-center motion-reduce:hidden">
        <button
          type="button"
          onClick={() => setPaused(!paused)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold text-ink-600 outline-none hover:text-ink-900 focus-visible:ring-[3px] focus-visible:ring-teal-500"
        >
          <Icon aria-hidden className="size-4" />
          {paused ? play : pause}
        </button>
      </div>
    </div>
  );
}
