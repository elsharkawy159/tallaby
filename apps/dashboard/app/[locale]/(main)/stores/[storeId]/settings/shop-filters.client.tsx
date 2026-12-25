"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, SlidersHorizontal } from "lucide-react";
import { SHOP_FILTERS_SETTINGS, type ShopFiltersSetting } from "@workspace/lib/stores/shop-filters";
import { OptionCard, OptionCards, SectionCard } from "@/components/seller-ui";
import { saveStoreShopFilters } from "./shop-filters.server";

/** The Products page filters choice, saved with the General form's save bar (ROADMAP.md F-154e). */
export function useStoreShopFilters(storeId: string, initial: ShopFiltersSetting) {
  const t = useTranslations("storeSettings");
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(initial);
  const dirty = value !== saved;

  return {
    value,
    setValue,
    dirty,
    /** Saves when changed; returns an error message or null. */
    save: async () => {
      if (!dirty) return null;
      const result = await saveStoreShopFilters(storeId, value);
      if (!result.success) return t(`errors.${result.error}`);
      setSaved(result.value);
      setValue(result.value);
      return null;
    },
    reset: () => setValue(saved),
  };
}

export function StoreShopFiltersCard({ filters, disabled }: { filters: ReturnType<typeof useStoreShopFilters>; disabled: boolean }) {
  const t = useTranslations("storeSettings.shopFilters");
  return (
    <SectionCard id="shop-filters" icon={SlidersHorizontal} title={t("title")} description={t("description")}>
      <OptionCards className="grid-cols-1 sm:grid-cols-2">
        {SHOP_FILTERS_SETTINGS.map((choice) => {
          const checked = filters.value === choice;
          return (
            <OptionCard
              key={choice}
              name="shop-filters"
              checked={checked}
              disabled={disabled}
              onChange={() => filters.setValue(choice)}
              title={
                <span className="flex items-center gap-1.5">
                  {t(`${choice}.title`)}
                  {checked && <Check aria-hidden className="size-4 text-(--s-primary)" />}
                </span>
              }
              description={t(`${choice}.description`)}
            />
          );
        })}
      </OptionCards>
    </SectionCard>
  );
}
