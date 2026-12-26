"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ImageOff, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { searchCouponProducts, type CouponProductOption } from "@/actions/coupons";
import { formatMoney } from "@/lib/i18n/format";
import { useAccountMoney } from "@/components/account-money.client";
import { RemoteImage } from "@/components/media/remote-image";
import { fieldClass } from "@/components/seller-ui";
import { useProductStoreId } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";

type Props = {
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  invalid?: boolean;
};

const SEARCH_THRESHOLD = 6;
const SEARCH_DEBOUNCE_MS = 300;

export function CouponProductPicker({ selectedIds, onChange, invalid }: Props) {
  const t = useTranslations("coupons.form");
  const storeId = useProductStoreId();
  const locale = useLocale();
  const { unit } = useAccountMoney();
  const [query, setQuery] = useState("");
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);

  // The picker loads products as the seller types, not the whole catalog with the page.
  const [visible, setVisible] = useState<CouponProductOption[] | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const firstLoad = useRef(true);
  const selectedRef = useRef(selectedIds);
  useEffect(() => {
    selectedRef.current = selectedIds;
  }, [selectedIds]);
  const search = query.trim();

  useEffect(() => {
    let live = true;
    const timer = setTimeout(
      () => {
        searchCouponProducts({ storeId, query: search, selectedIds: selectedRef.current })
          .then((found) => {
            if (!live) return;
            setVisible(found);
            if (!search && found.length > SEARCH_THRESHOLD) setShowSearch(true);
          })
          .catch(() => live && setVisible((current) => current ?? []));
      },
      firstLoad.current ? 0 : SEARCH_DEBOUNCE_MS,
    );
    firstLoad.current = false;
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [search, storeId]);

  const toggle = (id: string) =>
    onChange(selected.has(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id]);

  if (visible === null) {
    return <div className="h-32 animate-pulse rounded-2xl bg-(--s-fill)" aria-busy />;
  }

  if (visible.length === 0 && !search && !showSearch) {
    return (
      <p className="rounded-2xl border border-dashed border-(--s-field-strong) p-4 text-[13px] text-(--s-muted)">
        {t("noProducts")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={cn("text-[13px]", invalid ? "text-destructive" : "text-(--s-muted)")}>
          {selectedIds.length > 0
            ? t("selectedCount", { count: selectedIds.length })
            : t("selectedProductsHint")}
        </p>
        {showSearch && (
          <div className="relative w-full sm:w-56">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-(--s-subtle)" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("search")}
              aria-label={t("search")}
              className={cn(fieldClass, "h-(--s-h-md) ps-9")}
            />
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="py-4 text-center text-[13px] text-(--s-muted)">{t("noResults")}</p>
      ) : (
        <ul
          aria-label={t("selectedProducts")}
          className="grid max-h-80 grid-cols-1 gap-1.5 overflow-y-auto rounded-2xl border border-(--s-line) bg-(--s-surface) p-1.5 sm:grid-cols-2"
        >
          {visible.map((p) => {
            const isSelected = selected.has(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggle(p.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl p-1.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected ? "bg-(--s-focus-soft)" : "hover:bg-(--s-hover)"
                  )}
                >
                  <span className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-(--s-fill)">
                    {p.image ? (
                      // Imported product images can be on any host; RemoteImage serves those as is.
                      <RemoteImage src={p.image} alt="" fill sizes="44px" className="object-cover" />
                    ) : (
                      <span className="flex size-full items-center justify-center text-(--s-subtle)">
                        <ImageOff className="size-4" aria-hidden />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-1 text-[13px] font-semibold text-(--s-text)">{p.title}</span>
                    <span className="block text-xs text-(--s-subtle) tabular-nums">
                      {!p.isActive
                        ? t("notActive")
                        : p.price != null
                          ? formatMoney(p.price, locale, unit)
                          : null}
                    </span>
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded border transition-colors",
                      isSelected
                        ? "border-(--s-primary) bg-(--s-primary) text-white"
                        : "border-(--s-field-strong) bg-(--s-surface)"
                    )}
                  >
                    {isSelected && <Check className="size-3.5" />}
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
