"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { Grid2x2, Square } from "lucide-react";
import { useTranslations } from "next-intl";
import { CARD_SIZE_KEY } from "./shop-catalog.lib";
import s from "./shop-catalog.module.css";

const EVENT = "tl-card-size";
/** The choice of this visit when the browser refuses storage. */
let unsaved = false;

function read(): boolean {
  try {
    return localStorage.getItem(CARD_SIZE_KEY) === "big";
  } catch {
    return unsaved;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const useBigCards = () => useSyncExternalStore(subscribe, read, () => false);

/**
 * The box of the products grid, which sets how many cards are in a row.
 * `data-cards="big"` is the shopper's choice; on a full page load the script
 * the server puts in the box (`CARD_SIZE_SCRIPT`) sets it before the first paint.
 */
export function ShopCards({ column, children }: { column: boolean; children: ReactNode }) {
  const big = useBigCards();
  return (
    <div className={s.cards} data-cards={big ? "big" : undefined} data-column={column ? "" : undefined} suppressHydrationWarning>
      {children}
    </div>
  );
}

/** Bigger or smaller cards, remembered on this device. */
export function ShopCardSize() {
  const t = useTranslations("storefront.shopFilters");
  const big = useBigCards();
  const toggle = () => {
    unsaved = !big;
    try {
      localStorage.setItem(CARD_SIZE_KEY, big ? "small" : "big");
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
    window.dispatchEvent(new Event(EVENT));
  };
  const Icon = big ? Grid2x2 : Square;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={big}
      aria-label={t("bigCards")}
      title={t("bigCards")}
      className="grid size-11 shrink-0 place-items-center rounded-[min(var(--sf-radius,22px),22px)] border border-(--sf-line) text-(--sf-ink) hover:border-(--sf-ink) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sf-brand) noscript:hidden"
    >
      <Icon className="size-[18px]" aria-hidden />
    </button>
  );
}
