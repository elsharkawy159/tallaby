"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDownIcon } from "lucide-react";
import { souqOverflowStart } from "@/lib/souq/souq-departments.lib";

export type SouqRowItem = { id: string; label: string; href: string };

// Server render and tests have no layout effect; the browser measures before paint.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The department row's links (design proposal §3, P1). The list wraps inside a
 * one-line box with overflow hidden, so it never shows a second row, even
 * before this script runs. After layout the items that fell to a later line
 * (`souqOverflowStart` on their offsetTop, re-measured on resize) are listed
 * under "المزيد"; when everything fits the button goes away. Every link is in
 * the server HTML once (the row); the menu lists the overflow while open.
 */
export function SouqDepartmentRow({ items, moreLabel }: { items: SouqRowItem[]; moreLabel: string }) {
  const list = useRef<HTMLUListElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Before measuring, "More" would list everything.
  const [start, setStart] = useState(0);
  const [measured, setMeasured] = useState(false);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const measure = useCallback(() => {
    const el = list.current;
    if (!el) return;
    const tops = Array.from(el.children, (li) => (li as HTMLElement).offsetTop);
    setStart(souqOverflowStart(tops));
    setMeasured(true);
  }, []);

  useIsoLayoutEffect(() => {
    measure();
    const el = list.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  // A navigation closes the menu (adjusting state during render, not in an effect).
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const overflow = items.length - start;
  const showMore = !measured || overflow > 0;

  return (
    <>
      <ul ref={list} className="flex h-10 min-w-0 flex-1 flex-wrap overflow-hidden">
        {items.map((item, index) => (
          // Items that wrapped out of sight are listed under "More": keep them out of the
          // tab order and the accessibility tree too (visibility keeps the layout measured).
          <li key={item.id} className={measured && index >= start ? "invisible shrink-0" : "shrink-0"}>
            <Link
              href={item.href}
              className="block px-3 text-[13px] leading-10 whitespace-nowrap text-[#dce9ec] hover:bg-white/5 hover:text-white"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
      {showMore ? (
        <div
          ref={wrapper}
          className="relative h-full shrink-0"
          onKeyDown={(event) => {
            if (event.key === "Escape" && open) {
              event.preventDefault();
              setOpen(false);
              button.current?.focus();
            }
          }}
          onBlur={(event) => {
            if (open && event.relatedTarget && !wrapper.current?.contains(event.relatedTarget as Node)) setOpen(false);
          }}
        >
          <button
            ref={button}
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex h-full items-center gap-1 px-3 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-white/5 aria-expanded:bg-white/10"
          >
            {moreLabel}
            {measured ? <span className="tabular-nums text-white/70">({overflow})</span> : null}
            <ChevronDownIcon className="size-3.5" aria-hidden />
          </button>
          <ul
            hidden={!open}
            className="absolute end-0 top-full z-50 mt-1 max-h-[70dvh] w-60 overflow-y-auto rounded-xl border border-(--souq-line) bg-(--souq-panel) py-2 text-(--souq-ink) shadow-[0_16px_40px_rgba(13,58,71,0.22)]"
          >
            {/* The same links as the row (already in the HTML), so rendered only while open. */}
            {(open ? items.slice(start) : []).map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  prefetch={false}
                  className="block px-4 py-2 text-sm hover:bg-(--souq-brand-soft) hover:text-(--souq-brand) focus-visible:bg-(--souq-brand-soft) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--souq-brand)"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}
