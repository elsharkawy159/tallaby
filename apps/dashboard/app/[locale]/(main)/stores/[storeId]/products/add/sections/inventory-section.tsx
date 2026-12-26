"use client";

import { useRef } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { formatDate, formatNumber } from "@/lib/i18n/format";
import { Boxes, Wand2 } from "lucide-react";

import type { SellerPricingSettings } from "@/lib/utils/product-pricing.lib";
import {
  FieldError,
  FieldHint,
  FieldLabel,
  GroupInput,
  InputGroup,
  NumberStepper,
  SubHeading,
  ToggleRow,
} from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { MIN_ORDER_QUANTITY_MAX } from "@workspace/lib/orders/min-order-quantity";
import { PREORDER_DAYS_MAX, cairoToday, isPreorderDay, isPreorderDays, latestPreorderDay, preorderDayToDate } from "@workspace/lib/products/preorder";
import { LOW_STOCK_THRESHOLD_DEFAULT, LOW_STOCK_THRESHOLD_MAX, LOW_STOCK_THRESHOLD_MIN } from "@workspace/store-sections/low-stock";
import { Input } from "@workspace/ui/components/input";
import { wholeNumberText } from "@/components/form/whole-number.lib";
import { cn } from "@/lib/utils";
import { FIELD_CLASS } from "../form-kit";
import { generateSku } from "../add-product.lib";
import { useFieldError } from "./fields";
import { VariantsEditor } from "./variants-editor";
import { CollapsibleSection } from "./collapsible-section";

import type { AddProductFormData, SupportedLocale } from "../add-product.schema";

export function InventorySection({
  id = "sec-stock",
  sellerPricing,
  activeLocale,
}: {
  id?: string;
  sellerPricing: SellerPricingSettings;
  activeLocale: SupportedLocale;
}) {
  const t = useTranslations("productForm.sections.stock");
  const tPage = useTranslations("productForm.page");
  const locale = useLocale();
  const form = useFormContext<AddProductFormData>();
  const quantityError = useFieldError("quantity");
  const variantsError = useFieldError("variants");
  const preorderDateError = useFieldError("preorderShipsAt");
  const thresholdError = useFieldError("lowStockThreshold");
  const [variants, quantity, sku, trackStockValue, minOrderQuantity, preorderEnabled, preorderShipsAt, preorderShipsInDays, productType, showLowStockBadge] = useWatch({
    control: form.control,
    name: ["variants", "quantity", "sku", "trackStock", "minOrderQuantity", "preorderEnabled", "preorderShipsAt", "preorderShipsInDays", "productType", "showLowStockBadge"],
  });
  // A digital product (F-108a): no stock count, no pre-order and no options.
  const digital = productType === "digital";
  // Pre-order (0179, F-23b): stock isn't counted while it is on; turning it off gives back the switch's earlier value.
  const trackStockBeforePreorder = useRef<boolean | null>(null);
  const preorder = preorderEnabled === true;
  const today = cairoToday();
  // Unlimited stock (0138, F-51): the count is hidden, and stays saved as it was.
  const trackStock = trackStockValue !== false;
  const variantCount = (variants ?? []).length;
  const hasVariants = variantCount > 0;
  const stock = hasVariants
    ? (variants ?? []).reduce((sum, v) => sum + (typeof v?.stock === "number" ? v.stock : 0), 0)
    : typeof quantity === "number"
      ? quantity
      : 0;
  const summary = digital
    ? t("summaryDigital")
    : preorder
    ? isPreorderDay(preorderShipsAt)
      ? t("summaryPreorder", { date: formatDate(preorderDayToDate(preorderShipsAt), locale, { dateStyle: "medium", timeZone: "UTC" }) })
      : isPreorderDays(preorderShipsInDays)
        ? t("summaryPreorderDays", { days: preorderShipsInDays })
        : t("preorder")
    : !trackStock
    ? t("summaryUnlimited")
    : hasVariants
    ? t("summaryVariants", { count: variantCount, stock })
    : stock > 0
      ? t("summaryStock", { stock })
      : t("summaryOutOfStock");
  // The low-stock alert (0122, F-34) needs a real count: not for digital, unlimited or pre-order products.
  const lowStockAlert = !digital && trackStock;
  const lowStockOn = lowStockAlert && showLowStockBadge === true;

  return (
    <CollapsibleSection
      id={id}
      icon={Boxes}
      title={t("title")}

      summary={lowStockOn ? `${summary} · ${t("summaryLowStock")}` : summary}
      summaryTone={digital ? "ok" : preorder ? (preorderDateError ? "bad" : "ok") : !trackStock || stock > 0 ? "ok" : "need"}
      invalid={Boolean(quantityError || variantsError || preorderDateError || (lowStockOn && thresholdError))}
      filled={hasVariants || trackStock || preorder || Boolean(sku?.trim()) || (minOrderQuantity ?? 1) > 1}
    >
      {digital && <FieldHint>{t("digitalHint")}</FieldHint>}

      {!digital && <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      <Controller
        control={form.control}
        name="trackStock"
        render={({ field }) => (
          <ToggleRow
            id="track-stock"
            boxed
            checked={field.value !== false}
            onCheckedChange={field.onChange}
            disabled={preorder}
            title={t("trackStock")}
            description={t(preorder ? "trackStockPreorder" : "trackStockHint")}
          />
        )}
      />

      {trackStock && (
        <Controller
          control={form.control}
          name="hideWhenOutOfStock"
          render={({ field }) => (
            <ToggleRow
              id="hide-when-out-of-stock"
              boxed
              checked={field.value === true}
              onCheckedChange={field.onChange}
              title={t("hideWhenOut")}
              description={t("hideWhenOutHint")}
            />
          )}
        />
      )}

      {lowStockAlert && (
        <Controller
          control={form.control}
          name="showLowStockBadge"
          render={({ field }) => (
            <ToggleRow
              id="show-low-stock"
              boxed
              checked={field.value === true}
              onCheckedChange={field.onChange}
              title={t("lowStock")}
              description={t("lowStockDescription")}
            />
          )}
        />
      )}

      <Controller
        control={form.control}
        name="preorderEnabled"
        render={({ field }) => (
          <ToggleRow
            id="preorder"
            boxed
            checked={field.value === true}
            onCheckedChange={(on) => {
              if (on) {
                trackStockBeforePreorder.current = form.getValues("trackStock") !== false;
                form.setValue("trackStock", false, { shouldDirty: true });
              } else {
                form.setValue("trackStock", trackStockBeforePreorder.current ?? false, { shouldDirty: true });
                form.setValue("preorderShipsAt", null, { shouldDirty: true });
                form.setValue("preorderShipsInDays", null, { shouldDirty: true });
                trackStockBeforePreorder.current = null;
              }
              field.onChange(on);
            }}
            title={t("preorder")}
            description={t("preorderHint")}
          />
        )}
      />
      </div>}

      {/* Both optional, one at a time: a fixed date, or days counted from each order. */}
      {preorder && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="preorder-ships-at" note={tPage("optional")}>
            {t("preorderDate")}
          </FieldLabel>
          <Controller
            control={form.control}
            name="preorderShipsAt"
            render={({ field }) => (
              <InputGroup invalid={Boolean(preorderDateError)}>
                <GroupInput
                  id="preorder-ships-at"
                  type="date"
                  dir="ltr"
                  min={today}
                  max={latestPreorderDay(today)}
                  value={field.value ?? ""}
                  onChange={(event) => {
                    field.onChange(event.target.value || null);
                    if (event.target.value) form.setValue("preorderShipsInDays", null, { shouldDirty: true });
                  }}
                  onBlur={field.onBlur}
                  className="font-montserrat rtl:text-right"
                />
              </InputGroup>
            )}
          />
          <FieldError>{preorderDateError}</FieldError>
        </div>
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="preorder-days" note={tPage("optional")}>
            {t("preorderDays")}
          </FieldLabel>
          <Controller
            control={form.control}
            name="preorderShipsInDays"
            render={({ field }) => (
              <NumberStepper
                id="preorder-days"
                min={1}
                max={PREORDER_DAYS_MAX}
                value={field.value ?? undefined}
                onChange={(value) => {
                  field.onChange(value ?? null);
                  if (value) form.setValue("preorderShipsAt", null, { shouldDirty: true, shouldValidate: form.formState.submitCount > 0 });
                }}
                onBlur={field.onBlur}
                suffix={t("preorderDaysUnit")}
                decrementLabel={t("decrease")}
                incrementLabel={t("increase")}
              />
            )}
          />
        </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="sku" note={tPage("optional")}>
            {t("sku")}
          </FieldLabel>
          <Controller
            control={form.control}
            name="sku"
            render={({ field }) => (
              <InputGroup>
                <GroupInput
                  id="sku"
                  dir="ltr"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  {...field}
                  value={field.value ?? ""}
                  placeholder="PROD-12345"
                  className="font-montserrat rtl:text-right"
                />
                <button
                  type="button"
                  onClick={() =>
                    field.onChange(generateSku(form.getValues("localized.en.title")))
                  }
                  className="flex items-center gap-1.5 cursor-pointer border-s border-(--s-line-soft) bg-(--s-surface-2) px-3 text-xs font-semibold whitespace-nowrap text-(--s-subtle) transition-colors hover:text-(--s-primary)"
                >
                  <Wand2 className="size-3.5" />
                  {t("generate")}
                </button>
              </InputGroup>
            )}
          />
        </div>

        {/* With combinations, stock is set per combination below (the default one holds the product's quantity); this is the total. */}
        {!digital && trackStock && hasVariants && <div className="flex flex-col gap-1.5">
          <FieldLabel>{t("totalStock")}</FieldLabel>
          <div className="flex h-(--s-h-field) items-center rounded-(--s-r-field) border-[1.5px] border-(--s-line) bg-(--s-surface-2) px-3.5 font-montserrat text-sm font-semibold tabular-nums text-(--s-text)">
            {formatNumber(stock, locale)}
          </div>
          <FieldHint>{t("totalStockHint", { count: variantCount })}</FieldHint>
          <FieldError>{quantityError}</FieldError>
        </div>}

        {!digital && trackStock && !hasVariants && <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="quantity">
            {t("quantity")}
          </FieldLabel>
          <Controller
            control={form.control}
            name="quantity"
            render={({ field }) => (
              <NumberStepper
                id="quantity"
                value={field.value}
                onChange={(value) => field.onChange(value ?? 0)}
                onBlur={field.onBlur}
                invalid={Boolean(quantityError)}
                decrementLabel={t("decrease")}
                incrementLabel={t("increase")}
              />
            )}
          />
          <FieldError>{quantityError}</FieldError>
        </div>}

        {lowStockOn && <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="low-stock-threshold">{t("lowStockThreshold")}</FieldLabel>
          <Controller
            control={form.control}
            name="lowStockThreshold"
            render={({ field }) => (
              <>
                <Input
                  id="low-stock-threshold"
                  type="text"
                  inputMode="numeric"
                  dir="ltr"
                  value={field.value ?? ""}
                  placeholder={String(LOW_STOCK_THRESHOLD_DEFAULT)}
                  onChange={(e) => {
                    // Arabic digits accepted; out-of-range values show the error below (form schema).
                    const digits = wholeNumberText(e.target.value, LOW_STOCK_THRESHOLD_MAX);
                    field.onChange(digits === "" ? null : Number(digits));
                  }}
                  onBlur={field.onBlur}
                  aria-invalid={Boolean(thresholdError)}
                  className={cn(FIELD_CLASS, "font-montserrat max-md:text-base rtl:text-right")}
                />
                <FieldHint>{t("lowStockThresholdHint", { count: field.value ?? LOW_STOCK_THRESHOLD_DEFAULT })}</FieldHint>
              </>
            )}
          />
          <FieldError>{thresholdError ? t("lowStockThresholdInvalid", { min: LOW_STOCK_THRESHOLD_MIN, max: LOW_STOCK_THRESHOLD_MAX }) : null}</FieldError>
        </div>}

        <div className="flex flex-col gap-1.5">
          <FieldLabel htmlFor="min-order-quantity" note={tPage("optional")}>
            {t("minOrder")}
          </FieldLabel>
          <Controller
            control={form.control}
            name="minOrderQuantity"
            render={({ field }) => (
              <NumberStepper
                id="min-order-quantity"
                min={1}
                max={MIN_ORDER_QUANTITY_MAX}
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                decrementLabel={t("decrease")}
                incrementLabel={t("increase")}
              />
            )}
          />

          {trackStock && (minOrderQuantity ?? 1) > stock && stock > 0 && <p className="text-xs text-(--s-subtle)">{t("minOrderAboveStock")}</p>}
        </div>
      </div>

      {!digital && (
        <>
          <SubHeading>{t("variantsHeading")}</SubHeading>
          <VariantsEditor sellerPricing={sellerPricing} activeLocale={activeLocale} />
          <FieldError>{variantsError}</FieldError>
        </>
      )}
    </CollapsibleSection>
  );
}
