"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Search, X } from "lucide-react";
import { fieldClass } from "@/components/seller-ui";
import { cn } from "@/lib/utils";

const DEBOUNCE_MS = 300;

/**
 * Picks products of this store for a shipping rule, the "Try a cart"
 * tester or the products Tallaby Chat leaves out: the picked ones as chips, then a search over the store's products.
 * Loads as the seller types, never the whole catalog with the page.
 */
export function RuleProductPicker<P extends { id: string; title: string }>({
  storeId,
  find,
  selected,
  onAdd,
  onRemove,
  invalid,
}: {
  storeId: string;
  /** A server action that checks the store again. */
  find: (storeId: string, input: { query: string }) => Promise<P[]>;
  selected: { id: string; title: string }[];
  onAdd: (product: P) => void;
  onRemove: (id: string) => void;
  invalid?: boolean;
}) {
  const t = useTranslations("storeShippingRules.sheet");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<P[] | null>(null);
  const picked = new Set(selected.map((p) => p.id));

  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      find(storeId, { query: query.trim() })
        .then((list) => live && setFound(list))
        .catch(() => live && setFound([]));
    }, DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [query, storeId, find]);

  return (
    <div className="flex flex-col gap-2">
      {selected.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {selected.map((p) => (
            <li key={p.id} className="inline-flex max-w-full items-center gap-1 rounded-full bg-(--s-fill) py-0.5 ps-2.5 pe-1 text-xs text-(--s-text)">
              <span className="truncate">{p.title || p.id.slice(0, 8)}</span>
              <button
                type="button"
                aria-label={`${t("remove")} ${p.title}`}
                className="grid size-6 cursor-pointer place-items-center rounded-full hover:bg-(--s-hover)"
                onClick={() => onRemove(p.id)}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-(--s-subtle)" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("search")}
          aria-label={t("search")}
          aria-invalid={invalid || undefined}
          className={cn(fieldClass, "h-(--s-h-lg) ps-9")}
        />
      </div>
      {found === null ? (
        <div className="h-24 animate-pulse rounded-2xl bg-(--s-fill)" aria-busy />
      ) : found.length === 0 ? (
        <p className="py-3 text-center text-[13px] text-(--s-muted)">{t("noResults")}</p>
      ) : (
        <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto rounded-2xl border border-(--s-line) bg-(--s-surface) p-1.5">
          {found.map((p) => {
            const on = picked.has(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => (on ? onRemove(p.id) : onAdd(p))}
                  className={cn(
                    "flex min-h-(--s-h-md) w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-start text-[13px] text-(--s-text) outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    on ? "bg-(--s-focus-soft)" : "hover:bg-(--s-hover)",
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{p.title}</span>
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded border",
                      on ? "border-(--s-primary) bg-(--s-primary) text-white" : "border-(--s-field-strong)",
                    )}
                  >
                    {on && <Check className="size-3.5" />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
