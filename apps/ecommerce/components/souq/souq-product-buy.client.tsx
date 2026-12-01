"use client";

import { useState } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import type { SouqBuyOption } from "@/lib/souq/souq-product.lib";
import { souqAmount, souqPriceText } from "@/lib/souq/souq-price.lib";
import { SouqPrice } from "./souq-price";

type Props = {
  options: SouqBuyOption[];
  defaultOptionIndex: number;
  minQuantity: number;
  /** The product on the store's own page; F-118e replaces it with the cart handoff. */
  storeHref: string;
  storeName: string;
  locale: SouqLocale;
};

const buttonBase = "inline-flex h-11 flex-1 items-center justify-center rounded-lg px-4 text-sm font-semibold transition";

/**
 * Price, variant, quantity, stock and the two buy buttons. Both buttons open
 * the product on the store in a new tab (the ↗ hint says so); out of stock,
 * they are disabled.
 */
export function SouqProductBuy({ options, defaultOptionIndex, minQuantity, storeHref, storeName, locale }: Props) {
  const t = useTranslations("souq.product");
  const tPrice = useTranslations("souq.price");
  const [index, setIndex] = useState(defaultOptionIndex);
  const option = options[index] ?? options[0]!;
  const max = option.maxQuantity;
  const available = option.stock.kind !== "out" && (max == null || max >= minQuantity);
  const [quantity, setQuantity] = useState(minQuantity);
  const clamp = (n: number) => Math.max(minQuantity, max == null ? n : Math.min(n, Math.max(minQuantity, max)));
  const shown = clamp(quantity);
  const hasSale = option.listPrice != null && option.listPrice > option.price;
  const hasChoice = options.length > 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <SouqPrice value={option.price} locale={locale} className="text-2xl leading-7 font-bold text-(--souq-ink)" />
        {hasSale ? (
          <del className="text-sm text-(--souq-muted)">
            <span className="sr-only">{tPrice("was", { price: souqPriceText(option.listPrice as number, locale) })}</span>
            <span aria-hidden>{souqAmount(option.listPrice as number, locale)}</span>
          </del>
        ) : null}
        {hasSale && option.discountPercent != null && option.discountPercent > 0 ? (
          <span dir="ltr" className="rounded-full bg-(--souq-sale) px-2 py-0.5 text-xs font-bold text-white">
            −{option.discountPercent}%
          </span>
        ) : null}
      </div>

      {hasChoice ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{t("variant")}</legend>
          <div className="flex flex-wrap gap-2">
            {options.map((o, i) => (
              <button
                key={o.id ?? i}
                type="button"
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className={cn(
                  "min-h-9 max-w-full rounded-lg border px-3 py-1.5 text-sm break-words transition",
                  i === index ? "border-primary bg-primary/5 font-medium text-primary" : "hover:border-foreground/40",
                  o.stock.kind === "out" && "text-muted-foreground line-through",
                )}
              >
                {o.label || `#${i + 1}`}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      <p
        className={cn(
          "text-sm font-medium",
          option.stock.kind === "out" || !available
            ? "text-destructive"
            : option.stock.kind === "low"
              ? "text-amber-700"
              : "text-emerald-700",
        )}
      >
        {!available || option.stock.kind === "out"
          ? t("outOfStock")
          : option.stock.kind === "low"
            ? t("onlyLeft", { count: option.stock.count })
            : t("inStock")}
      </p>

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-medium">{t("quantity")}</span>
        <div className="inline-flex h-10 items-center rounded-lg border">
          <button
            type="button"
            aria-label={t("decrease")}
            disabled={!available || shown <= minQuantity}
            onClick={() => setQuantity(clamp(shown - 1))}
            className="flex size-10 items-center justify-center disabled:opacity-40"
          >
            <MinusIcon className="size-4" aria-hidden />
          </button>
          <output aria-live="polite" className="w-10 text-center text-sm font-semibold tabular-nums">
            {shown}
          </output>
          <button
            type="button"
            aria-label={t("increase")}
            disabled={!available || (max != null && shown >= max)}
            onClick={() => setQuantity(clamp(shown + 1))}
            className="flex size-10 items-center justify-center disabled:opacity-40"
          >
            <PlusIcon className="size-4" aria-hidden />
          </button>
        </div>
        {minQuantity > 1 ? <span className="text-xs text-muted-foreground">{t("minQuantity", { count: minQuantity })}</span> : null}
      </div>

      <div className="space-y-2">
        <div className="flex gap-2">
          {available ? (
            <>
              {/* eslint-disable-next-line react/jsx-no-target-blank -- noopener without noreferrer: the store sees Souq as the referrer */}
              <a
                href={storeHref}
                target="_blank"
                rel="nofollow noopener"
                className={cn(buttonBase, "bg-primary text-primary-foreground hover:opacity-90")}
              >
                {t("buyNow")}
              </a>
              {/* eslint-disable-next-line react/jsx-no-target-blank -- noopener without noreferrer: the store sees Souq as the referrer */}
              <a
                href={storeHref}
                target="_blank"
                rel="nofollow noopener"
                className={cn(buttonBase, "border border-primary text-primary hover:bg-primary hover:text-primary-foreground")}
              >
                {t("addToCart")}
              </a>
            </>
          ) : (
            <>
              <button type="button" disabled className={cn(buttonBase, "bg-primary text-primary-foreground opacity-40")}>
                {t("buyNow")}
              </button>
              <button type="button" disabled className={cn(buttonBase, "border border-primary text-primary opacity-40")}>
                {t("addToCart")}
              </button>
            </>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{t("opensStore", { store: storeName })}</p>
      </div>
    </div>
  );
}
