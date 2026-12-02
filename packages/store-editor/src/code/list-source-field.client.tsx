"use client";

import { useTranslations } from "next-intl";
import { Label } from "@workspace/ui/components/label";
import { COLLECTION_LIST_SOURCES, MAX_CATEGORY_INDEX, MAX_SOURCE_OFFSET, PRODUCT_LIST_SOURCES, SOURCE_LIMIT, isListSource, type ListSettingType } from "@workspace/store-sections/code-vocabulary";
import { PRODUCT_SORTS, type PropDefinition } from "@workspace/store-sections/render";
import type { EditorCategory, EditorForm, EditorProduct } from "../editor.dto";
import { Field } from "../inspector/editor-inspector.client";

const PICKED = "picked";

/**
 * A list setting of a code section: which records it shows (F-121). Products
 * and categories are picked by hand, or come from a source ("Best sellers")
 * with its own choices; blog posts are always the newest. Half-typed numbers
 * are stored as they are: the host clamps them (`normalizeListSource`).
 */
export function ListSourceField({
  id,
  type,
  value,
  max,
  onChange,
  uiLocale,
  catalog,
}: {
  id: string;
  type: ListSettingType;
  value: unknown;
  /** Most records the setting holds. */
  max: number;
  onChange: (value: unknown) => void;
  uiLocale: string;
  catalog: { products: EditorProduct[]; categories: EditorCategory[]; forms: EditorForm[] };
}) {
  const t = useTranslations("storeEditor.code.content.list");
  const both = (text: string) => ({ ar: text, en: text });
  const source = isListSource(value) ? (value as Record<string, unknown>) : null;
  const set = (key: string, next: unknown) => {
    const changed = { ...source, [key]: next };
    if (next == null || next === "" || next === "default") delete changed[key];
    onChange(changed);
  };
  const part = (key: string, prop: Omit<PropDefinition, "key" | "label">, text: string, shown: unknown = source?.[key]) => (
    <div key={key} className="space-y-1.5">
      <Label htmlFor={`${id}-${key}`} className="text-xs font-normal text-muted-foreground">
        {text}
      </Label>
      <Field id={`${id}-${key}`} prop={{ key, label: both(text), ...prop }} value={shown} onChange={(next) => set(key, next)} uiLocale={uiLocale} catalog={catalog} />
    </div>
  );

  const choices =
    type === "product_list"
      ? PRODUCT_LIST_SOURCES.map((key) => ({ value: key, label: t(`products.${key}`) }))
      : type === "collection_list"
        ? COLLECTION_LIST_SOURCES.map((key) => ({ value: key, label: t(`categories.${key}`) }))
        : [];
  const limit = { type: "number" as const, min: 1, max };
  return (
    <div className="space-y-2.5">
      {type !== "article_list" && (
        <select
          id={id}
          value={source ? String(source.source) : PICKED}
          onChange={(e) => onChange(e.target.value === PICKED ? [] : { source: e.target.value, limit: Math.min(SOURCE_LIMIT[type], max) })}
          className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value={PICKED}>{t("picked")}</option>
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      )}
      {!source && type !== "article_list" && (
        <Field
          id={`${id}-picked`}
          prop={{ key: "picked", label: both(t("picked")), type: type === "product_list" ? "products" : "categories" }}
          value={value}
          onChange={(next) => onChange(Array.isArray(next) ? next.slice(0, max) : next)}
          uiLocale={uiLocale}
          catalog={catalog}
        />
      )}
      {source?.source === "category" && (
        <>
          {part("category", { type: "category" }, t("category"))}
          {!source.category && part("category_index", { type: "number", min: 1, max: MAX_CATEGORY_INDEX }, t("categoryPlace"))}
        </>
      )}
      {source?.source === "children" && part("parent", { type: "mainCategory" }, t("parent"))}
      {source && type === "product_list" && source.source !== "related" &&
        part("sort", { type: "select", options: PRODUCT_SORTS.map((key) => ({ value: key, label: both(t(`sort.${key}`)) })) }, t("order"), source.sort ?? "default")}
      {type === "article_list" ? (
        // The first field carries the setting's own id, for its label.
        <Field id={id} prop={{ key: "limit", label: both(t("limit")), ...limit }} value={source?.limit} onChange={(next) => onChange({ source: "newest", ...source, limit: next })} uiLocale={uiLocale} catalog={catalog} />
      ) : (
        source && part("limit", limit, t("limit"))
      )}
      {source && part("offset", { type: "number", min: 0, max: MAX_SOURCE_OFFSET }, t("offset"))}
    </div>
  );
}
