"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

/**
 * A rail's header and its scrolling row (design proposal P7): scroll-snap on
 * every screen, and from `md` up two round arrows that move one view at a time
 * and disable at either end. Works in RTL (scrollLeft runs 0 → negative there).
 * The cards stay server-rendered children; this only adds the arrows.
 */
export function SouqRailTrack({
  header,
  prevLabel,
  nextLabel,
  children,
}: {
  header: React.ReactNode;
  prevLabel: string;
  nextLabel: string;
  children: React.ReactNode;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const travelled = Math.abs(el.scrollLeft);
    const room = el.scrollWidth - el.clientWidth;
    setEdges({ start: travelled <= 1, end: travelled >= room - 1 });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [measure]);

  const move = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = el.clientWidth * 0.9 * direction * (rtl ? -1 : 1);
    el.scrollBy({ left: step, behavior: reduce ? "auto" : "smooth" });
  };

  const arrow =
    "inline-flex size-8 items-center justify-center rounded-full border border-(--souq-line) bg-(--souq-panel) text-(--souq-muted) transition hover:border-(--souq-brand) hover:text-(--souq-brand) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--souq-brand) disabled:pointer-events-none disabled:opacity-40";

  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        {header}
        {edges.start && edges.end ? null : (
          <div className="hidden shrink-0 gap-1.5 md:flex">
            <button type="button" className={arrow} aria-label={prevLabel} disabled={edges.start} onClick={() => move(-1)}>
              <ChevronRightIcon aria-hidden className="size-4 ltr:rotate-180" />
            </button>
            <button type="button" className={arrow} aria-label={nextLabel} disabled={edges.end} onClick={() => move(1)}>
              <ChevronLeftIcon aria-hidden className="size-4 ltr:rotate-180" />
            </button>
          </div>
        )}
      </div>
      <ul
        ref={track}
        className="souq-rail-track -mx-3 flex snap-x snap-mandatory scroll-px-3 gap-3 overflow-x-auto px-3 pb-1 md:-mx-5 md:scroll-px-5 md:px-5"
      >
        {children}
      </ul>
    </>
  );
}
