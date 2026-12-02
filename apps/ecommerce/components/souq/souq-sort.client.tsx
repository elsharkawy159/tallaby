"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckIcon, ChevronDownIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { souqQueryToSearchParams, type SouqQuery, type SouqSort } from "@workspace/lib/souq";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";

export const SOUQ_SORTS: SouqSort[] = ["relevance", "newest", "price_asc", "price_desc", "best_selling", "top_rated"];

/** The sort dialog of the phone bar (opened by `SouqDialogButton target={SOUQ_SORT_ID}`). */
export const SOUQ_SORT_ID = "souq-sort";

type Props = { query: SouqQuery; basePath: string; locale: SouqLocale };

const sortHref = ({ query, basePath, locale }: Props, sort: SouqSort) =>
  souqHref(locale, basePath, souqQueryToSearchParams({ ...query, sort, page: 1 }));

/**
 * Desktop sort menu (design proposal §5): a button «الترتيب: الأنسب ▾» and a
 * list of links (same filters, new sort, page 1). Closes on Esc (focus back
 * on the button), outside press, Tab out and a followed link.
 */
export function SouqSortMenu(props: Props) {
  const t = useTranslations("souq.sort");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="relative hidden lg:block"
      onBlur={(e) => {
        if (!root.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="souq-sort-menu"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-(--souq-line) bg-(--souq-panel) px-3 text-sm text-(--souq-ink) transition hover:border-(--souq-brand)"
      >
        <span className="text-(--souq-muted)">{t("label")}:</span>
        <span className="font-semibold">{t(props.query.sort)}</span>
        <ChevronDownIcon className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open ? (
        <ul
          id="souq-sort-menu"
          className="absolute end-0 top-full z-30 mt-1 w-56 overflow-hidden rounded-xl border border-(--souq-line) bg-(--souq-panel) py-1 shadow-lg"
        >
          {SOUQ_SORTS.map((sort) => {
            const current = sort === props.query.sort;
            return (
              <li key={sort}>
                <Link
                  href={sortHref(props, sort)}
                  prefetch={false}
                  aria-current={current ? "true" : undefined}
                  onClick={() => setOpen(false)}
                  className={`flex h-10 items-center gap-2 px-3 text-sm hover:bg-(--souq-brand-soft) focus-visible:bg-(--souq-brand-soft) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--souq-brand) ${
                    current ? "font-semibold text-(--souq-brand)" : "text-(--souq-ink)"
                  }`}
                >
                  <span className="flex-1">{t(sort)}</span>
                  {current ? <CheckIcon className="size-4" aria-hidden /> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

/**
 * Phone sort: a bottom sheet (native modal dialog) with the six orders as
 * radio-style rows. Plain links (a full load), so the sheet never outlives
 * the page it sorted. Esc and the close button need no script.
 */
export function SouqSortSheet(props: Props) {
  const t = useTranslations("souq.sort");
  const tf = useTranslations("souq.filters");
  return (
    <dialog
      id={SOUQ_SORT_ID}
      aria-labelledby={`${SOUQ_SORT_ID}-title`}
      className="souq-sheet m-0 mt-auto w-full max-w-none rounded-t-2xl bg-(--souq-panel) p-0 text-(--souq-ink)"
    >
      <div className="flex items-center justify-between border-b border-(--souq-line) px-5 py-3">
        <h2 id={`${SOUQ_SORT_ID}-title`} className="text-base font-bold">
          {t("label")}
        </h2>
        <form method="dialog">
          <button
            type="submit"
            aria-label={tf("close")}
            className="-me-2 inline-flex size-10 items-center justify-center rounded-full text-(--souq-muted) hover:bg-(--souq-chip)"
          >
            <XIcon className="size-5" aria-hidden />
          </button>
        </form>
      </div>
      <ul className="py-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {SOUQ_SORTS.map((sort) => {
          const current = sort === props.query.sort;
          return (
            <li key={sort}>
              <a
                href={sortHref(props, sort)}
                aria-current={current ? "true" : undefined}
                className="flex min-h-12 items-center gap-3 px-5 text-[15px] hover:bg-(--souq-brand-soft)"
              >
                <span
                  aria-hidden
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    current ? "border-(--souq-brand)" : "border-(--souq-line)"
                  }`}
                >
                  {current ? <span className="size-2.5 rounded-full bg-(--souq-brand)" /> : null}
                </span>
                <span className={current ? "font-semibold" : undefined}>{t(sort)}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </dialog>
  );
}
