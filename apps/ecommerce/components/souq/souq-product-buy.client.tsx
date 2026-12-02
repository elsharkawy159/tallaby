"use client";

import { createContext, use, useMemo, useState, type ReactNode } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";
import type { SouqBuyOption } from "@/lib/souq/souq-product.lib";
import { souqAmount, souqPriceText } from "@/lib/souq/souq-price.lib";
import { souqHandoffHref } from "@/lib/souq/souq-handoff.lib";
import { SouqPrice } from "./souq-price";

/**
 * The Souq product page's buy state (F-118d, design proposal §7): the chosen
 * variant and quantity, shared by the gallery, the price, the variant chips,
 * the buy box and the phone buy bar. Everything here comes from
 * `souqProductView` (no seller id). Buy now and Add to cart open Souq's `/go`
 * in a new tab, `nofollow`, with the chosen variant and quantity (F-118e cart
 * handoff): `/go` signs on the server and the store adds the item to its own
 * cart, then shows the cart (Add to cart) or checkout (Buy now). With the
 * handoff off, `/go` opens the store's product page as before.
 */
type BuyState = {
  options: SouqBuyOption[];
  index: number;
  setIndex: (index: number) => void;
  option: SouqBuyOption;
  quantity: number;
  setQuantity: (quantity: number) => void;
  minQuantity: number;
  /** In stock at the minimum quantity. */
  available: boolean;
  /** Souq's `/go` links for the chosen variant and quantity. */
  buyNowHref: string;
  addToCartHref: string;
  storeName: string;
  locale: SouqLocale;
};

const BuyContext = createContext<BuyState | null>(null);

function useBuy(): BuyState {
  const state = use(BuyContext);
  if (!state) throw new Error("Souq buy components must be inside SouqProductProvider");
  return state;
}

/** The chosen option, or null outside a provider (the gallery then shows the product photos). */
export function useSouqSelectedOption(): SouqBuyOption | null {
  return use(BuyContext)?.option ?? null;
}

export function SouqProductProvider({
  options,
  defaultOptionIndex,
  minQuantity,
  subdomain,
  slug,
  storeName,
  locale,
  children,
}: {
  options: SouqBuyOption[];
  defaultOptionIndex: number;
  minQuantity: number;
  /** The product's Souq address (`/p/<subdomain>/<slug>`): `/go` looks it up in the catalog. */
  subdomain: string;
  slug: string;
  storeName: string;
  locale: SouqLocale;
  children: ReactNode;
}) {
  const [index, setIndex] = useState(defaultOptionIndex);
  const [wanted, setQuantity] = useState(minQuantity);
  const option = options[index] ?? options[0]!;
  const max = option.maxQuantity;
  const available = option.stock.kind !== "out" && (max == null || max >= minQuantity);
  const quantity = Math.max(minQuantity, max == null ? wanted : Math.min(wanted, Math.max(minQuantity, max)));
  // Every variant is named, a single one too (a product without variants has one option and no id).
  const target = { subdomain, slug, variantId: option.id, quantity };
  const buyNowHref = souqHandoffHref(locale, { ...target, buyNow: true });
  const addToCartHref = souqHandoffHref(locale, { ...target, buyNow: false });
  const state = useMemo<BuyState>(
    () => ({ options, index, setIndex, option, quantity, setQuantity, minQuantity, available, buyNowHref, addToCartHref, storeName, locale }),
    [options, index, option, quantity, minQuantity, available, buyNowHref, addToCartHref, storeName, locale],
  );
  return <BuyContext value={state}>{children}</BuyContext>;
}

/** Price, the struck list price, the discount and "Save N" for the chosen option. */
export function SouqProductPrice({ size = "lg" }: { size?: "lg" | "md" }) {
  const { option, locale } = useBuy();
  const t = useTranslations("souq");
  const hasSale = option.listPrice != null && option.listPrice > option.price;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <SouqPrice
          value={option.price}
          locale={locale}
          className={cn("font-extrabold text-(--souq-ink)", size === "lg" ? "text-[28px] leading-8" : "text-2xl leading-7")}
        />
        {hasSale ? (
          <del className="text-sm text-(--souq-muted)">
            <span className="sr-only">{t("price.was", { price: souqPriceText(option.listPrice as number, locale) })}</span>
            <span aria-hidden>{souqAmount(option.listPrice as number, locale)}</span>
          </del>
        ) : null}
        {hasSale && option.discountPercent != null && option.discountPercent > 0 ? (
          <span dir="ltr" className="rounded-md bg-(--souq-sale) px-1.5 py-0.5 text-xs font-bold text-white">
            −{option.discountPercent}%
          </span>
        ) : null}
      </div>
      {hasSale ? (
        <p className="text-sm font-semibold text-(--souq-sale)">
          {t("card.save", { amount: souqPriceText((option.listPrice as number) - option.price, locale) })}
        </p>
      ) : null}
    </div>
  );
}

/** The variant chips; nothing for a product without a choice. A variant without stock stays pickable, struck. */
export function SouqVariantPicker() {
  const { options, index, setIndex } = useBuy();
  const t = useTranslations("souq.product");
  if (options.length < 2) return null;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-semibold text-(--souq-ink)">
        {t("variant")}
        <span className="font-normal text-(--souq-muted)">
          {": "}
          <bdi>{options[index]?.label}</bdi>
        </span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o, i) => (
          <button
            key={o.id ?? i}
            type="button"
            dir="auto"
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
            className={cn(
              "min-h-10 max-w-full rounded-lg border px-3 py-1.5 text-sm break-words transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--souq-brand)",
              i === index
                ? "border-(--souq-brand) bg-(--souq-brand-soft) font-semibold text-(--souq-brand) ring-1 ring-(--souq-brand)"
                : "border-(--souq-line) bg-(--souq-panel) text-(--souq-ink) hover:border-(--souq-muted)",
              o.stock.kind === "out" && "border-dashed text-(--souq-muted) line-through",
            )}
          >
            {o.label || `#${i + 1}`}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** متوفر / متبقي N فقط / غير متوفر, as the store's page reads the stock. */
export function SouqStockLine() {
  const { option, available } = useBuy();
  const t = useTranslations("souq.product");
  const out = !available || option.stock.kind === "out";
  return (
    <p
      data-stock={out ? "out" : option.stock.kind}
      className={cn(
        "text-sm font-semibold",
        out ? "text-(--souq-sale)" : option.stock.kind === "low" ? "text-amber-700 dark:text-amber-400" : "text-(--souq-ok)",
      )}
    >
      {out ? t("outOfStock") : option.stock.kind === "low" ? t("onlyLeft", { count: option.stock.count }) : t("inStock")}
    </p>
  );
}

export function SouqQuantity() {
  const { option, quantity, setQuantity, minQuantity, available } = useBuy();
  const t = useTranslations("souq.product");
  const max = option.maxQuantity;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm font-medium text-(--souq-ink)">{t("quantity")}</span>
      <div className="inline-flex h-10 items-center rounded-lg border border-(--souq-line) bg-(--souq-panel)">
        <button
          type="button"
          aria-label={t("decrease")}
          disabled={!available || quantity <= minQuantity}
          onClick={() => setQuantity(quantity - 1)}
          className="flex size-10 items-center justify-center disabled:opacity-40"
        >
          <MinusIcon className="size-4" aria-hidden />
        </button>
        <output aria-live="polite" className="w-10 text-center text-sm font-semibold tabular-nums">
          {quantity}
        </output>
        <button
          type="button"
          aria-label={t("increase")}
          disabled={!available || (max != null && quantity >= max)}
          onClick={() => setQuantity(quantity + 1)}
          className="flex size-10 items-center justify-center disabled:opacity-40"
        >
          <PlusIcon className="size-4" aria-hidden />
        </button>
      </div>
      {minQuantity > 1 ? <span className="text-xs text-(--souq-muted)">{t("minQuantity", { count: minQuantity })}</span> : null}
    </div>
  );
}

const buttonBase =
  "inline-flex min-w-0 items-center justify-center rounded-lg px-3 font-bold whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--souq-brand)";
const filled = "bg-(--souq-brand) text-white hover:bg-(--souq-brand-deep)";
const outline = "border border-(--souq-brand) bg-(--souq-panel) text-(--souq-brand) hover:bg-(--souq-brand-soft)";

/** Buy now (filled) and Add to cart (outline); disabled while the chosen option can't be bought. */
function BuyButtons({ compact = false }: { compact?: boolean }) {
  const { available, buyNowHref, addToCartHref } = useBuy();
  const t = useTranslations("souq.product");
  const size = compact ? "h-11 flex-1 text-[13px]" : "h-12 w-full text-[15px]";
  // The bar puts "Add to cart" first (the start side), the box stacks Buy now on top.
  const buttons = [
    { key: "buy", label: t("buyNow"), style: filled, href: buyNowHref },
    { key: "add", label: t("addToCart"), style: outline, href: addToCartHref },
  ];
  const ordered = compact ? [...buttons].reverse() : buttons;
  return (
    <div className={cn("flex gap-2", compact ? "flex-1" : "flex-col")}>
      {ordered.map((b) =>
        available ? (
          // eslint-disable-next-line react/jsx-no-target-blank -- noopener without noreferrer: the store sees Souq as the referrer
          <a key={b.key} href={b.href} target="_blank" rel="nofollow noopener" className={cn(buttonBase, size, b.style)}>
            {b.label}
          </a>
        ) : (
          <button key={b.key} type="button" disabled className={cn(buttonBase, size, b.style, "cursor-not-allowed opacity-40")}>
            {b.label}
          </button>
        ),
      )}
    </div>
  );
}

/**
 * The buy box (third column from `lg`, under the details below it): price
 * (from `lg`, the details column shows it before), stock, quantity, the two
 * buttons (from `md`; phones use the bar), the new-tab note and `children`
 * (the policy links and the sold-by card, rendered on the server).
 */
export function SouqBuyBox({ children }: { children?: ReactNode }) {
  const { storeName } = useBuy();
  const t = useTranslations("souq.product");
  return (
    <div className="space-y-4">
      <div className="hidden lg:block">
        <SouqProductPrice size="md" />
      </div>
      <SouqStockLine />
      <SouqQuantity />
      <div className="hidden md:block">
        <BuyButtons />
      </div>
      <p className="text-xs leading-5 text-(--souq-muted)">{t("opensStore", { store: storeName })}</p>
      {children}
    </div>
  );
}

/**
 * Phones (< md): price and the two buttons fixed at the bottom of the screen,
 * in place of the bottom nav, which the product page hides (`souqBottomNavTab`).
 * `souq.css` pads the page by the bar's height, so it never covers the footer.
 */
export function SouqBuyBar() {
  const { option, locale } = useBuy();
  const t = useTranslations("souq");
  const hasSale = option.listPrice != null && option.listPrice > option.price;
  return (
    <div
      role="region"
      aria-label={t("product.buyBar")}
      data-souq-buy-bar
      className="souq-buy-bar fixed inset-x-0 bottom-0 z-40 border-t border-(--souq-line) bg-(--souq-panel) pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgb(22_32_42/0.08)] md:hidden"
    >
      <div className="flex h-16 items-center gap-3 px-3">
        <div className="flex shrink-0 flex-col leading-tight">
          <SouqPrice value={option.price} locale={locale} className="text-[17px] leading-6 font-extrabold text-(--souq-ink)" />
          {hasSale ? (
            <del className="text-xs text-(--souq-muted)">
              <span className="sr-only">{t("price.was", { price: souqPriceText(option.listPrice as number, locale) })}</span>
              <span aria-hidden>{souqAmount(option.listPrice as number, locale)}</span>
            </del>
          ) : null}
        </div>
        <BuyButtons compact />
      </div>
    </div>
  );
}
