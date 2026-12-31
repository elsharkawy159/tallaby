"use client";

import { useEffect, useState } from "react";
import { Plus, Printer, Search, Tag, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatPricePlain, type CurrencyLabel } from "@workspace/lib";
import { CheckRow, EmptyState, Field, IconButton, NativeSelect, Note, Row, Rows, SectionCard, SellerButton, TextInput } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import {
  LABEL_MAX_ITEMS,
  LABEL_MAX_TOTAL,
  LABEL_PARTS,
  LABEL_SIZE_IDS,
  barcodeWidth,
  labelKey,
  printLabelsHref,
  type LabelPart,
  type LabelSizeId,
} from "@/lib/labels/labels.lib";
import type { LabelItem } from "@/lib/labels/labels.query";
import { searchLabelItems } from "./label-printer.server";

type Picked = LabelItem & { quantity: number };

/** Apps › Product labels (ROADMAP.md F-208): pick products, how many and the size, then print in a new tab. */
export function LabelPrinterApp({ storeId, currency }: { storeId: string; currency: CurrencyLabel }) {
  const t = useTranslations("labelPrinter");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; items: LabelItem[] | null } | null>(null);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [size, setSize] = useState<LabelSizeId>("a4_65");
  const [parts, setParts] = useState<readonly LabelPart[]>(LABEL_PARTS);

  useEffect(() => {
    let stale = false;
    const timer = window.setTimeout(() => {
      void searchLabelItems(storeId, query).then(
        (items) => { if (!stale) setResult({ query, items }); },
        () => { if (!stale) setResult({ query, items: null }); },
      );
    }, 250);
    return () => { stale = true; window.clearTimeout(timer); };
  }, [query, storeId]);

  const total = picked.reduce((sum, item) => sum + item.quantity, 0);
  const full = picked.length >= LABEL_MAX_ITEMS || total >= LABEL_MAX_TOTAL;
  const pickedKeys = new Set(picked.map(labelKey));
  const noBarcode = parts.includes("barcode") ? picked.filter((item) => barcodeWidth(item.code, size) === null) : [];
  const about = (item: LabelItem) => [item.option, formatPricePlain(item.price, locale, currency), item.code].filter(Boolean).join(" · ");

  const setQuantity = (key: string, value: string) =>
    setPicked((list) => {
      const others = list.reduce((sum, item) => (labelKey(item) === key ? sum : sum + item.quantity), 0);
      const quantity = Math.max(1, Math.min(Math.trunc(Number(value)) || 1, LABEL_MAX_TOTAL - others));
      return list.map((item) => (labelKey(item) === key ? { ...item, quantity } : item));
    });
  const togglePart = (part: LabelPart, on: boolean) => setParts(LABEL_PARTS.filter((p) => (p === part ? on : parts.includes(p))));

  const ready = picked.length > 0 && parts.length > 0;

  return (
    <>
      <SectionCard icon={Search} title={t("products")} description={t("productsHint")}>
        <TextInput type="search" maxLength={100} value={query} aria-label={t("search")} placeholder={t("search")} onChange={(event) => setQuery(event.target.value)} />
        {result?.items?.length ? (
          <Rows className="max-h-80 overflow-y-auto" aria-busy={result.query !== query}>
            {result.items.map((item) => {
              const key = labelKey(item);
              return (
                <Row
                  key={key}
                  title={item.title}
                  description={about(item)}
                  end={
                    <SellerButton
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={full || pickedKeys.has(key)}
                      onClick={() => setPicked((list) => [...list, { ...item, quantity: 1 }])}
                    >
                      <Plus aria-hidden />
                      {t(pickedKeys.has(key) ? "added" : "add")}
                    </SellerButton>
                  }
                />
              );
            })}
          </Rows>
        ) : (
          <p role="status" className="text-[13px] text-(--s-subtle)">
            {t(!result ? "loading" : result.items === null ? "searchError" : "noProducts")}
          </p>
        )}
        {full && <Note tone="amber">{t("limit", { items: LABEL_MAX_ITEMS, labels: LABEL_MAX_TOTAL })}</Note>}
      </SectionCard>

      <SectionCard icon={Tag} title={t("labels")} description={t("labelsCount", { count: total })}>
        {picked.length ? (
          <Rows>
            {picked.map((item) => {
              const key = labelKey(item);
              return (
                <Row
                  key={key}
                  title={item.title}
                  description={about(item)}
                  end={
                    <div className="flex items-center gap-2">
                      <TextInput
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={LABEL_MAX_TOTAL}
                        className="w-20"
                        aria-label={t("quantityOf", { name: [item.title, item.option].filter(Boolean).join(" ") })}
                        value={item.quantity}
                        onChange={(event) => setQuantity(key, event.target.value)}
                      />
                      <IconButton type="button" aria-label={t("remove")} title={t("remove")} onClick={() => setPicked((list) => list.filter((other) => labelKey(other) !== key))}>
                        <X aria-hidden />
                      </IconButton>
                    </div>
                  }
                />
              );
            })}
          </Rows>
        ) : (
          <EmptyState icon={Tag} title={t("empty")} description={t("emptyHint")} />
        )}

        <Field label={t("size")} htmlFor="label-size" note={t(size.startsWith("a4") ? "sheetNote" : "rollNote")}>
          <NativeSelect id="label-size" value={size} onChange={(event) => setSize(event.target.value as LabelSizeId)}>
            {LABEL_SIZE_IDS.map((id) => (
              <option key={id} value={id}>{t(`sizes.${id}`)}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label={t("show")} error={parts.length ? undefined : t("showOne")}>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {LABEL_PARTS.map((part) => (
              <CheckRow key={part} checked={parts.includes(part)} onChange={(event) => togglePart(part, event.target.checked)} label={t(`parts.${part}`)} />
            ))}
          </div>
        </Field>
        {noBarcode.length > 0 && <Note tone="amber">{t("noBarcode", { count: noBarcode.length, name: noBarcode[0]!.title })}</Note>}

        {ready ? (
          <SellerButton asChild className="self-start">
            <Link href={printLabelsHref({ storeId, lines: picked, size, parts, autoPrint: true })} target="_blank">
              <Printer aria-hidden />
              {t("print")}
            </Link>
          </SellerButton>
        ) : (
          <SellerButton type="button" disabled className="self-start">
            <Printer aria-hidden />
            {t("print")}
          </SellerButton>
        )}
      </SectionCard>
    </>
  );
}
