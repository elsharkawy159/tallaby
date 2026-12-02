"use client";

import { useState } from "react";
import { SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";

/** Stores shown before "عرض N متاجر أخرى", and from how many the search box shows. */
export const SOUQ_STORE_FILTER_VISIBLE = 8;

type Store = { subdomain: string; name: string; count: number; checked: boolean };

/**
 * The store checkboxes of the filter form (a GET form: `store=<subdomain>`).
 * Over 8 stores: the first 8 plus every checked one, "عرض N متاجر أخرى", and a
 * search box that narrows the list by name. Hidden rows stay in the form, so
 * a checked store is never lost; the search box has no `name`, so it never
 * reaches the URL. Before hydration the first 8 (and the checked) show.
 */
export function SouqStoreFilter({ stores }: { stores: Store[] }) {
  const t = useTranslations("souq.filters");
  const [expanded, setExpanded] = useState(false);
  const [term, setTerm] = useState("");
  const many = stores.length > SOUQ_STORE_FILTER_VISIBLE;
  const needle = term.trim().toLocaleLowerCase();
  const shown = (store: Store, i: number) =>
    needle
      ? store.name.toLocaleLowerCase().includes(needle) || store.subdomain.includes(needle)
      : expanded || !many || i < SOUQ_STORE_FILTER_VISIBLE || store.checked;
  const visible = stores.filter(shown).length;
  const rest = stores.length - stores.filter((s, i) => i < SOUQ_STORE_FILTER_VISIBLE || s.checked).length;

  return (
    <div className="space-y-2">
      {many ? (
        <label className="relative block">
          <span className="sr-only">{t("storeSearch")}</span>
          <SearchIcon className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-(--souq-muted)" aria-hidden />
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={t("storeSearch")}
            className="h-9 w-full rounded-lg border border-(--souq-line) bg-(--souq-panel) ps-8 pe-2 text-sm"
          />
        </label>
      ) : null}
      <ul className="space-y-1">
        {stores.map((s, i) => (
          <li key={s.subdomain} hidden={!shown(s, i)}>
            <label className="flex min-h-8 cursor-pointer items-center gap-2">
              <input type="checkbox" name="store" value={s.subdomain} defaultChecked={s.checked} className="size-4 accent-(--souq-brand)" />
              <bdi className="line-clamp-1 min-w-0 flex-1 break-words">{s.name}</bdi>
              <span className="text-xs text-(--souq-muted) tabular-nums">{s.count}</span>
            </label>
          </li>
        ))}
      </ul>
      {needle && visible === 0 ? <p className="text-xs text-(--souq-muted)">{t("storeNone")}</p> : null}
      {many && !needle && rest > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="text-[13px] font-semibold text-(--souq-brand) hover:underline"
        >
          {expanded ? t("storeLess") : t("storeMore", { count: rest })}
        </button>
      ) : null}
    </div>
  );
}
