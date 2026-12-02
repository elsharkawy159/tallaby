"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { SOUQ_DIALOG_OPEN_EVENT } from "./souq-dialog.client";

export type SouqDrawerItem = {
  id: string;
  label: string;
  href: string;
  count: number;
  children: { id: string; label: string; href: string; count: number }[];
};

type Labels = { departments: string; deals: string; back: string; viewAll: string };

const row = "souq-drawer-row";

/**
 * The phone drawer's department list and its one-level drill-down (design
 * proposal §3 phone). Rendered in the browser on the first open only: the
 * links are already in the server HTML of the desktop mega menu (crawl,
 * audit L1), so the drawer adds only this compact list to the page, not a
 * second copy of every link. Closing the drawer returns to the list.
 */
export function SouqDrawerNav({
  departments,
  dealsHref,
  rtl,
  labels,
  footer,
}: {
  departments: SouqDrawerItem[];
  dealsHref: string;
  rtl: boolean;
  /** `viewAll` holds `{name}`. */
  labels: Labels;
  /** Server-rendered rows under the list (sell, how it works). */
  footer: ReactNode;
}) {
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const lastDrill = useRef<string | null>(null);

  useEffect(() => {
    const dialog = ref.current?.closest("dialog");
    if (!dialog) return;
    const onOpen = () => setReady(true);
    const onClose = () => setActive(null);
    dialog.addEventListener(SOUQ_DIALOG_OPEN_EVENT, onOpen);
    dialog.addEventListener("close", onClose);
    return () => {
      dialog.removeEventListener(SOUQ_DIALOG_OPEN_EVENT, onOpen);
      dialog.removeEventListener("close", onClose);
    };
  }, []);

  // Focus the panel just shown (its back button), or the department it came from.
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    if (active) {
      box.querySelector<HTMLElement>("[data-drill-back]")?.focus();
    } else if (lastDrill.current) {
      box.querySelector<HTMLElement>(`[data-drill="${CSS.escape(lastDrill.current)}"]`)?.focus();
      lastDrill.current = null;
    }
  }, [active]);

  const Forward = rtl ? ChevronLeftIcon : ChevronRightIcon;
  const Back = rtl ? ChevronRightIcon : ChevronLeftIcon;
  const current = active ? departments.find((d) => d.id === active) : undefined;

  return (
    <div
      ref={ref}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      // A followed link navigates client-side: close the drawer with it.
      onClick={(event) => {
        if ((event.target as Element).closest("a")) ref.current?.closest("dialog")?.close();
      }}
    >
      {!ready ? null : current ? (
        <nav aria-label={current.label}>
          <button
            type="button"
            data-drill-back
            onClick={() => setActive(null)}
            className="flex min-h-12 w-full items-center gap-2 border-b border-(--souq-line) px-4 text-sm font-semibold text-(--souq-brand) hover:bg-(--souq-brand-soft) focus-visible:bg-(--souq-brand-soft) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--souq-brand)"
          >
            <Back className="size-4" aria-hidden />
            {labels.back}
          </button>
          <p className="px-5 pt-4 pb-1 text-base font-bold text-(--souq-ink)">{current.label}</p>
          <ul className="pb-3">
            <li>
              <Link prefetch={false} href={current.href} className={`${row} font-semibold text-(--souq-brand)`}>
                {labels.viewAll.replace("{name}", current.label)}
              </Link>
            </li>
            {current.children.map((c) => (
              <li key={c.id}>
                <Link prefetch={false} href={c.href} className={row}>
                  <span className="truncate">{c.label}</span>
                  <span className="souq-count" aria-hidden>
                    {c.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : (
        <nav aria-label={labels.departments}>
          <ul className="py-2">
            <li>
              <Link prefetch={false} href={dealsHref} className={`${row} font-bold text-(--souq-brand)`}>
                {labels.deals}
              </Link>
            </li>
            {departments.map((d) => (
              <li key={d.id}>
                {d.children.length > 0 ? (
                  <button
                    type="button"
                    data-drill={d.id}
                    onClick={() => {
                      lastDrill.current = d.id;
                      setActive(d.id);
                    }}
                    className={row}
                  >
                    <span className="truncate">{d.label}</span>
                    <span className="souq-count" aria-hidden>
                      {d.count}
                    </span>
                    <Forward className="size-4 shrink-0 text-(--souq-muted)" aria-hidden />
                  </button>
                ) : (
                  <Link prefetch={false} href={d.href} className={row}>
                    <span className="truncate">{d.label}</span>
                    <span className="souq-count" aria-hidden>
                      {d.count}
                    </span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
          {footer}
        </nav>
      )}
    </div>
  );
}
