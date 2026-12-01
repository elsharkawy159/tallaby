"use client";

import { useId, useRef, useState } from "react";
import { cn } from "@workspace/ui/lib/utils";

/**
 * Tabs over server-rendered panels (the home best sellers' department tabs).
 * Every panel is in the HTML, so the page stays one cached render; this only
 * switches which one shows. Before hydration the first panel shows. Arrow
 * keys follow the reading direction; Home and End jump to the ends.
 */
export function SouqHomeTabs({
  title,
  label,
  tabs,
  children,
}: {
  title: React.ReactNode;
  label: string;
  tabs: { id: string; label: string }[];
  /** One panel per tab, in the same order. */
  children: React.ReactNode[];
}) {
  const base = useId();
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusTab = (index: number) => {
    const next = (index + tabs.length) % tabs.length;
    setActive(next);
    refs.current[next]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    if (event.key === "ArrowRight") focusTab(index + (rtl ? -1 : 1));
    else if (event.key === "ArrowLeft") focusTab(index + (rtl ? 1 : -1));
    else if (event.key === "Home") focusTab(0);
    else if (event.key === "End") focusTab(tabs.length - 1);
    else return;
    event.preventDefault();
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2.5">
        {title}
        {tabs.length > 1 ? (
          <div
            role="tablist"
            aria-label={label}
            className="souq-rail-track -mx-3 flex w-[calc(100%+1.5rem)] gap-1.5 overflow-x-auto px-3 md:mx-0 md:w-auto md:px-0"
          >
            {tabs.map((tab, i) => (
              <button
                key={tab.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${i}`}
                aria-selected={i === active}
                aria-controls={`${base}-panel-${i}`}
                tabIndex={i === active ? 0 : -1}
                onClick={() => setActive(i)}
                onKeyDown={(event) => onKeyDown(event, i)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--souq-brand)",
                  i === active
                    ? "border-(--souq-brand) bg-(--souq-brand-soft) font-semibold text-(--souq-brand)"
                    : "border-(--souq-line) text-(--souq-ink) hover:border-(--souq-brand)",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {children.map((panel, i) => (
        <div
          key={tabs[i]?.id ?? i}
          role={tabs.length > 1 ? "tabpanel" : undefined}
          id={`${base}-panel-${i}`}
          aria-labelledby={tabs.length > 1 ? `${base}-tab-${i}` : undefined}
          hidden={i !== active}
        >
          {panel}
        </div>
      ))}
    </>
  );
}
