"use client";

import * as React from "react";
import { Pause, Play } from "lucide-react";

/** The moving rows with a button that stops them, for touch screens and anyone the motion bothers (marketing.css, `.store-marquee`). */
export function ThemeWallFrame({ pause, play, children }: { pause: string; play: string; children: React.ReactNode }) {
  const [paused, setPaused] = React.useState(false);
  const Icon = paused ? Play : Pause;
  return (
    <div className="relative">
      <div dir="ltr" data-paused={paused || undefined} className="store-marquee no-scrollbar flex flex-col gap-4 overflow-hidden py-1 md:gap-6">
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
