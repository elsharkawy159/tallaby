"use client";

import { Controller, useFormContext, useWatch, type FieldPath } from "react-hook-form";
import { useTranslations } from "next-intl";
import { SlidersHorizontal } from "lucide-react";
import { Input } from "@workspace/ui/components/input";
import { BUY_LABEL_MAX, COUNTDOWN_HOURS_MAX, LIVE_VIEWS_LIMIT, PAGE_OPTIONS_DEFAULTS, SHOWN_STOCK_MAX } from "@workspace/lib/products/page-options";
import { contentDirClass } from "@/lib/i18n/content-dir";
import { cn } from "@/lib/utils";
import { FIELD_CLASS, FieldError, FieldLabel, NumberStepper, ToggleRow } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { CollapsibleSection } from "./collapsible-section";
import { useFieldError } from "./fields";
import type { AddProductFormData, SupportedLocale } from "../add-product.schema";

export const ADVANCED_SECTION_ID = "sec-advanced";

type Switch = Extract<
  FieldPath<AddProductFormData>,
  | "directCheckout"
  | "showLiveViews"
  | "hideFromListings"
  | "pageOptions.buyOnPage"
  | "pageOptions.stickyBuy"
  | "pageOptions.fakeStock"
  | "pageOptions.countdown"
  | "pageOptions.hideHeader"
  | "pageOptions.hideStock"
>;
type Count = Extract<
  FieldPath<AddProductFormData>,
  "pageOptions.liveViewsMin" | "pageOptions.liveViewsMax" | "pageOptions.fakeStockCount" | "pageOptions.countdownHours"
>;

/**
 * Advanced settings of the product's own page (0203, F-128b): how it sells
 * (button text, skip the cart, buy on the page, a fixed buy button), the
 * seller's own visitors, stock and countdown numbers, and what to hide.
 * All off until the seller turns them on.
 */
export function AdvancedSection({ activeLocale }: { activeLocale: SupportedLocale }) {
  const t = useTranslations("productForm.sections.advanced");
  const form = useFormContext<AddProductFormData>();
  const rangeError = useFieldError("pageOptions.liveViewsMax");
  const [options, directCheckout, showLiveViews, hideFromListings] = useWatch({
    control: form.control,
    name: ["pageOptions", "directCheckout", "showLiveViews", "hideFromListings"],
  });
  const on = [
    Boolean(options?.buyLabelAr?.trim() || options?.buyLabelEn?.trim()),
    directCheckout,
    showLiveViews,
    hideFromListings,
    options?.buyOnPage,
    options?.stickyBuy,
    options?.fakeStock,
    options?.countdown,
    options?.hideHeader,
    options?.hideStock,
  ].filter(Boolean).length;

  const toggle = (name: Switch, key: string, hint = false) => (
    <Controller
      control={form.control}
      name={name}
      render={({ field }) => (
        <ToggleRow
          id={`advanced-${key}`}
          boxed
          checked={field.value === true}
          onCheckedChange={(checked) => {
            field.onChange(checked);
            // A wrong range would block the save with its fields out of sight.
            if (name === "showLiveViews" && !checked) {
              form.setValue("pageOptions.liveViewsMin", PAGE_OPTIONS_DEFAULTS.liveViewsMin);
              form.setValue("pageOptions.liveViewsMax", PAGE_OPTIONS_DEFAULTS.liveViewsMax);
              form.clearErrors("pageOptions");
            }
          }}
          title={t(key)}
          description={hint ? t(`${key}Hint`) : undefined}
        />
      )}
    />
  );

  const count = (name: Count, key: string, max: number) => (
    <div className="flex min-w-0 flex-col gap-1.5">
      <FieldLabel htmlFor={`advanced-${key}`}>{t(key)}</FieldLabel>
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <NumberStepper
            id={`advanced-${key}`}
            min={1}
            max={max}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            invalid={name === "pageOptions.liveViewsMax" && Boolean(rangeError)}
            decrementLabel={t("decrease")}
            incrementLabel={t("increase")}
          />
        )}
      />
    </div>
  );

  return (
    <CollapsibleSection
      id={ADVANCED_SECTION_ID}
      icon={SlidersHorizontal}
      title={t("title")}
      summary={on ? t("summaryOn", { count: on }) : t("summaryOff")}
      summaryTone={on ? "ok" : "muted"}
      filled={on > 0}
      invalid={Boolean(rangeError)}
    >
      {(["en", "ar"] as const).map((loc) => {
        const name = loc === "ar" ? "pageOptions.buyLabelAr" : "pageOptions.buyLabelEn";
        return (
          <div key={loc} className={cn("flex flex-col gap-1.5", activeLocale !== loc && "hidden")} lang={loc}>
            <FieldLabel htmlFor={`buy-label-${loc}`} locale={loc}>
              {t("buyLabel")}
            </FieldLabel>
            <Input
              id={`buy-label-${loc}`}
              {...form.register(name)}
              maxLength={BUY_LABEL_MAX}
              placeholder={t(loc === "ar" ? "buyLabelPlaceholderAr" : "buyLabelPlaceholderEn")}
              className={cn(FIELD_CLASS, "max-md:text-base", contentDirClass(loc))}
            />
          </div>
        );
      })}

      <div className="grid grid-cols-1 gap-2.5 @md:grid-cols-2">
        {toggle("directCheckout", "skipCart", true)}
        {toggle("pageOptions.buyOnPage", "buyOnPage", true)}
        {toggle("pageOptions.stickyBuy", "stickyBuy")}
        {toggle("hideFromListings", "hideFromListings", true)}
        {toggle("pageOptions.hideHeader", "hideHeader")}
        {toggle("pageOptions.hideStock", "hideStock")}
      </div>

      {toggle("showLiveViews", "fakeVisitors")}
      {showLiveViews && (
        <div className="flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-3.5">
            {count("pageOptions.liveViewsMin", "visitorsMin", LIVE_VIEWS_LIMIT)}
            {count("pageOptions.liveViewsMax", "visitorsMax", LIVE_VIEWS_LIMIT)}
          </div>
          <FieldError>{rangeError}</FieldError>
        </div>
      )}

      {toggle("pageOptions.fakeStock", "fakeStock", true)}
      {options?.fakeStock && <div className="@md:max-w-xs">{count("pageOptions.fakeStockCount", "fakeStockCount", SHOWN_STOCK_MAX)}</div>}

      {toggle("pageOptions.countdown", "countdown", true)}
      {options?.countdown && <div className="@md:max-w-xs">{count("pageOptions.countdownHours", "countdownHours", COUNTDOWN_HOURS_MAX)}</div>}
    </CollapsibleSection>
  );
}
