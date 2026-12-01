"use client";

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon } from "lucide-react";

export type SouqMegaDepartment = { id: string; label: string; href: string; count: number };

const HOVER_OPEN_MS = 150;
const HOVER_CLOSE_MS = 250;

/**
 * "كل الأقسام" (design proposal §3, P1): the department list on the start side
 * (all departments with counts) and the sub-category columns of the active one.
 * Opens on click, on hover after 150 ms, and with ArrowDown on the trigger;
 * ArrowUp/Down/Home/End move through the list (focus = active department),
 * ArrowLeft (RTL) / ArrowRight (LTR) enters the columns, Esc closes and returns
 * focus to the trigger. The column panels are server-rendered (`panels`), all
 * in the HTML (crawlable, audit L1), only the active one shown. The panel is
 * positioned against the nearest positioned ancestor (the department row).
 */
export function SouqMegaMenu({
  label,
  departments,
  panels,
}: {
  label: string;
  departments: SouqMegaDepartment[];
  panels: Record<string, ReactNode>;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(departments[0]?.id ?? "");
  const openedByHover = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const panelId = useId();
  const pathname = usePathname();

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const close = useCallback((focusTrigger: boolean) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setOpen(false);
    if (focusTrigger) trigger.current?.focus();
  }, []);

  // A navigation (a link in the menu, or anywhere) closes it (state adjusted during render).
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    setOpen(false);
  }

  // A press outside closes it.
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, close]);

  useEffect(() => clearTimer, []);

  const items = () => Array.from(list.current?.querySelectorAll<HTMLAnchorElement>("[data-mega-item]") ?? []);
  const focusItem = (index: number) => {
    const all = items();
    if (all.length === 0) return;
    all[(index + all.length) % all.length]?.focus();
  };
  // The list is hidden until open: a focus asked for while closed waits for the render.
  const pendingFocus = useRef<number | null>(null);
  const openAndFocus = (index: number) => {
    openedByHover.current = false;
    if (open) return focusItem(index);
    pendingFocus.current = index;
    setOpen(true);
  };
  useEffect(() => {
    if (!open || pendingFocus.current === null) return;
    const all = Array.from(list.current?.querySelectorAll<HTMLAnchorElement>("[data-mega-item]") ?? []);
    all[(pendingFocus.current + all.length) % all.length]?.focus();
    pendingFocus.current = null;
  }, [open]);

  const onTriggerKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openAndFocus(0);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openAndFocus(-1);
    }
  };

  const onListKey = (event: KeyboardEvent<HTMLUListElement>) => {
    const all = items();
    const index = all.indexOf(document.activeElement as HTMLAnchorElement);
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const inward = rtl ? "ArrowLeft" : "ArrowRight";
    if (event.key === "ArrowDown") focusItem(index + 1);
    else if (event.key === "ArrowUp") focusItem(index - 1);
    else if (event.key === "Home") focusItem(0);
    else if (event.key === "End") focusItem(-1);
    else if (event.key === inward) {
      const panel = wrapper.current?.querySelector<HTMLElement>(`[data-mega-panel="${CSS.escape(active)}"]`);
      panel?.querySelector<HTMLElement>("a")?.focus();
    } else return;
    event.preventDefault();
  };

  return (
    <div
      ref={wrapper}
      className="h-full"
      onMouseLeave={() => {
        clearTimer();
        if (open && openedByHover.current) timer.current = setTimeout(() => close(false), HOVER_CLOSE_MS);
      }}
      onMouseEnter={clearTimer}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          close(true);
        }
      }}
      onBlur={(event) => {
        // Focus left the trigger and the panel (Tab out): close.
        if (open && event.relatedTarget && !wrapper.current?.contains(event.relatedTarget as Node)) close(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          clearTimer();
          openedByHover.current = false;
          setOpen((v) => !v);
        }}
        onMouseEnter={() => {
          if (open) return;
          clearTimer();
          timer.current = setTimeout(() => {
            openedByHover.current = true;
            setOpen(true);
          }, HOVER_OPEN_MS);
        }}
        onKeyDown={onTriggerKey}
        className="flex h-full items-center gap-2 pe-3 text-[13px] font-bold whitespace-nowrap text-white hover:bg-white/5 aria-expanded:bg-white/10 ps-2 -ms-2 rounded-sm"
      >
        <MenuIcon className="size-4" aria-hidden />
        {label}
      </button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-0 top-full z-50 px-3 pt-1 md:px-6"
      >
        <div className="mx-auto grid max-w-[1392px] grid-cols-[15rem_1fr] overflow-hidden rounded-b-xl rounded-t-md border border-(--souq-line) bg-(--souq-panel) text-(--souq-ink) shadow-[0_16px_40px_rgba(13,58,71,0.22)] lg:grid-cols-[17rem_1fr]">
          <ul
            ref={list}
            aria-label={label}
            onKeyDown={onListKey}
            className="max-h-[min(70dvh,36rem)] overflow-y-auto border-e border-(--souq-line) bg-(--souq-stage) py-2"
          >
            {departments.map((d) => (
              <li key={d.id}>
                <Link
                  href={d.href}
                  prefetch={false}
                  data-mega-item
                  aria-current={d.id === active ? "true" : undefined}
                  onFocus={() => setActive(d.id)}
                  onMouseEnter={() => setActive(d.id)}
                  className="flex items-center gap-3 px-4 py-2 text-sm text-(--souq-ink) outline-none hover:bg-(--souq-panel) focus-visible:bg-(--souq-panel) focus-visible:ring-2 focus-visible:ring-(--souq-brand) focus-visible:ring-inset aria-[current=true]:bg-(--souq-panel) aria-[current=true]:font-semibold aria-[current=true]:text-(--souq-brand)"
                >
                  <span className="min-w-0 flex-1 truncate">{d.label}</span>
                  <span className="text-xs tabular-nums text-(--souq-muted)">{d.count}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="max-h-[min(70dvh,36rem)] overflow-y-auto p-5">
            {departments.map((d) => (
              <div key={d.id} data-mega-panel={d.id} hidden={d.id !== active}>
                {panels[d.id]}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
