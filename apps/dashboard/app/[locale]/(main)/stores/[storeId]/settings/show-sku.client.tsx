"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Barcode } from "lucide-react";
import { SectionCard, Toggle } from "@/components/seller-ui";
import { saveStoreShowSku } from "./show-sku.server";

/** "Show the product code", saved with the General form's save bar (ROADMAP.md F-173). */
export function useStoreShowSku(storeId: string, initial: boolean) {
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
      const result = await saveStoreShowSku(storeId, value);
      if (!result.success) return t(`errors.${result.error}`);
      setSaved(result.value);
      setValue(result.value);
      return null;
    },
    reset: () => setValue(saved),
  };
}

export function StoreShowSkuCard({ showSku, disabled }: { showSku: ReturnType<typeof useStoreShowSku>; disabled: boolean }) {
  const t = useTranslations("storeSettings.showSku");
  return (
    <SectionCard
      id="show-sku"
      icon={Barcode}
      title={t("title")}
      description={t("description")}
      action={<Toggle className="max-[600px]:min-h-10" aria-label={t("title")} checked={showSku.value} disabled={disabled} onCheckedChange={showSku.setValue} />}
    />
  );
}
