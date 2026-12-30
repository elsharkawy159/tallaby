"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition, type ComponentProps, type ReactNode } from "react";
import { Check, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@workspace/ui/components/sheet";
import { Link, useRouter } from "@/i18n/navigation";
import type { FilterChoice, ShopFilterView } from "@/lib/store-site/shop-filter-view.lib";
import { shopFormHref } from "@/lib/store-site/shop-filters.lib";
import { SHOP_COUNT_ID, SHOP_FILTERS_ID } from "./shop-catalog.lib";
import catalog from "./shop-catalog.module.css";
import s from "../storefront.module.css";

/** Choices shown before "Show more". */
const SHORT_LIST = 8;

const RING = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sf-brand)";
const PEER_RING = "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-(--sf-brand)";
/** Edge of a control, mixed from the ink so it shows on light and dark pages. */
const EDGE = "border-[color-mix(in_srgb,var(--sf-ink)_48%,var(--sf-paper))]";
const SMALL_RADIUS = "rounded-[min(var(--sf-radius,6px),6px)]";
const BOX_RADIUS = "rounded-[min(var(--sf-radius,10px),10px)]";
const PILL_RADIUS = "rounded-[min(var(--sf-radius,22px),22px)]";
const HEADING_FONT = "[font-family:var(--sf-font-heading,var(--sf-font-body,inherit)),system-ui,sans-serif]";

// ------------------------------------------------------------- navigation

type ShopNavigation = { pending: boolean; go: (href: string) => void };
const ShopNavigationContext = createContext<ShopNavigation>({ pending: false, go: () => {} });

/** Every filter change of the page goes through one transition: the list stays, dimmed, until the new one is ready. */
export function ShopNavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = useCallback((href: string) => startTransition(() => router.push(href, { scroll: false })), [router]);
  const value = useMemo(() => ({ pending, go }), [pending, go]);

  useEffect(() => {
    if (!pending) return;
    // A removed chip takes the focus with it: put it on the new count, not back at the top of the page.
    return () => {
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) document.getElementById(SHOP_COUNT_ID)?.focus({ preventScroll: true });
      });
    };
  }, [pending]);

  return <ShopNavigationContext value={value}>{children}</ShopNavigationContext>;
}

/** The products: dimmed while a new list loads. */
export function ShopResults({ children }: { children: ReactNode }) {
  const { pending } = useContext(ShopNavigationContext);
  return (
    <div aria-busy={pending || undefined} className={cn("transition-opacity duration-200 motion-reduce:transition-none", pending && "opacity-50")}>
      {children}
    </div>
  );
}

/** A link that changes the filters: a plain link before hydration, the shared transition after. */
export function FilterLink({ href, onClick, ...props }: Omit<ComponentProps<typeof Link>, "href" | "onClick"> & { href: string; onClick?: () => void }) {
  const { go } = useContext(ShopNavigationContext);
  return (
    <Link
      {...props}
      href={href}
      scroll={false}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onClick?.();
        go(href);
      }}
    />
  );
}

const never = () => () => {};
/** False in the server's HTML and until the page's scripts run. */
const useHydrated = () => useSyncExternalStore(never, () => true, () => false);

// ---------------------------------------------------------------- the form

type FormVariant = "side" | "top" | "sheet";

export type ShopFilterFormProps = {
  view: ShopFilterView;
  basePath: string;
  locale: string;
  /** The currency's text, shown with the price fields. */
  currency: string;
  clearHref: string;
  /** Products listed for the page as loaded; null when not known. */
  total: number | null;
};

const countPicked = (choices: FilterChoice[]) => choices.filter((c) => c.checked).length;

/** The picks the page shows, as one comparable text. */
function pickedKey(view: ShopFilterView): string {
  const values = (list: FilterChoice[]) => list.filter((c) => c.checked).map((c) => c.value);
  return JSON.stringify([view.hidden, view.price?.from, view.price?.to, values(view.colors), values(view.sizes), values(view.brands), view.rating?.picked, view.sale?.checked, view.stock?.checked]);
}

/**
 * The filters as a GET form. `side` and `top` apply each change at once, built
 * from what the form holds now (never from the props, which a quick second
 * click would find out of date); `sheet` applies on its button.
 */
export function ShopFilterForm({ view, basePath, locale, currency, clearHref, total, variant, onApply }: ShopFilterFormProps & { variant: FormVariant; onApply?: () => void }) {
  const t = useTranslations("storefront.shopFilters");
  const { pending, go } = useContext(ShopNavigationContext);
  const ref = useRef<HTMLFormElement>(null);
  const asked = useRef<string | null>(null);
  const [changed, setChanged] = useState(false);
  const live = variant !== "sheet";
  const hydrated = useHydrated();

  const apply = useCallback(() => {
    if (!ref.current) return;
    const href = shopFormHref(basePath, new FormData(ref.current).entries());
    // Enter in a price field both changes and submits.
    if (href === asked.current) return;
    asked.current = href;
    go(href);
  }, [basePath, go]);

  // The browser's own `change`: at once for a box, on blur or Enter for a price.
  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    const onChange = () => (live ? apply() : setChanged(true));
    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, [live, apply]);

  // When the page shows other picks (a chip removed, Back), the form follows. Not while clicks are
  // still on their way, and never over a price being typed.
  const picked = pickedKey(view);
  useEffect(() => {
    const form = ref.current;
    if (!form || !live || pending) return;
    const active = document.activeElement;
    const draft = active instanceof HTMLInputElement && active.type === "text" && form.contains(active) ? active : null;
    const typed = draft?.value ?? "";
    form.reset();
    if (draft) draft.value = typed;
    asked.current = null;
  }, [picked, live, pending]);

  const groups = (
    <>
      {view.price && (
        <Group variant={variant} title={t("price")} picked={view.price.from !== null || view.price.to !== null ? 1 : 0}>
          <PriceFields price={view.price} currency={currency} locale={locale} />
        </Group>
      )}
      {view.colors.length > 0 && (
        <Group variant={variant} title={t("color")} picked={countPicked(view.colors)}>
          <ChoiceList choices={view.colors}>{(c) => <SwatchChoice key={c.value} choice={c} />}</ChoiceList>
        </Group>
      )}
      {view.sizes.length > 0 && (
        <Group variant={variant} title={t("size")} picked={countPicked(view.sizes)}>
          <ChoiceList choices={view.sizes} boxes>
            {(c) => <SizeChoice key={c.value} choice={c} />}
          </ChoiceList>
        </Group>
      )}
      {view.brands.length > 0 && (
        <Group variant={variant} title={t("brand")} picked={countPicked(view.brands)}>
          <ChoiceList choices={view.brands}>{(c) => <CheckRow key={c.value} name="brand" value={c.value} label={c.label} count={c.count} checked={c.checked} />}</ChoiceList>
        </Group>
      )}
      {view.rating && (
        <Group variant={variant} title={t("rating")} picked={view.rating.picked ? 1 : 0}>
          <div className="flex flex-col">
            <CheckRow type="radio" name="rating" value="" label={t("ratingAny")} checked={view.rating.picked === null} />
            <CheckRow type="radio" name="rating" value="4" label={t("rating4")} count={view.rating.count4} checked={view.rating.picked === 4} />
            <CheckRow type="radio" name="rating" value="3" label={t("rating3")} count={view.rating.count3} checked={view.rating.picked === 3} />
          </div>
        </Group>
      )}
      {(view.sale || view.stock) && (
        <div className={variant === "top" ? "flex flex-col lg:flex-row lg:gap-2" : "border-t border-(--sf-line) py-2.5"}>
          {view.sale && <Toggle variant={variant} name="sale" label={t("sale")} {...view.sale} />}
          {view.stock && <Toggle variant={variant} name="stock" label={t("stock")} {...view.stock} />}
        </div>
      )}
    </>
  );

  return (
    <form
      ref={ref}
      method="get"
      autoComplete="off"
      aria-label={t("title")}
      onSubmit={(event) => {
        event.preventDefault();
        apply();
        onApply?.();
      }}
      className={cn(variant === "top" && "flex flex-col lg:flex-row lg:flex-wrap lg:gap-2", variant === "sheet" && "flex min-h-0 flex-1 flex-col")}
    >
      {/* The address's own query (a theme preview's edition), which a form sent without scripts would drop. */}
      {[...new URLSearchParams(basePath.split("?")[1]), ...view.hidden].map(([name, value]) => (
        <input key={`${name}=${value}`} type="hidden" name={name} value={value} />
      ))}
      {variant === "sheet" ? (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 [&>*:first-child]:border-t-0">{groups}</div>
          <div className="flex shrink-0 items-center gap-3 border-t border-(--sf-line) px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {view.picked > 0 && (
              <FilterLink href={clearHref} onClick={onApply} className={cn("inline-flex h-12 shrink-0 items-center px-2 text-sm font-medium underline underline-offset-4", SMALL_RADIUS, RING)}>
                {t("clearAll")}
              </FilterLink>
            )}
            <button type="submit" className={cn("store-button h-12 min-w-0 flex-1 bg-(--sf-brand) px-4 font-semibold text-(--sf-brand-ink) transition-opacity hover:opacity-90 motion-reduce:transition-none", PILL_RADIUS, RING)}>
              {changed || total === null ? t("show") : t("showCount", { count: total })}
            </button>
          </div>
        </>
      ) : (
        <>
          {groups}
          {/* Until scripts run nothing applies by itself. */}
          {!hydrated && (
            <button type="submit" className={cn(catalog.late, "store-button mt-3 h-11 w-full bg-(--sf-brand) px-5 font-semibold text-(--sf-brand-ink)", variant === "top" && "lg:mt-0 lg:w-auto", PILL_RADIUS, RING)}>
              {t("show")}
            </button>
          )}
        </>
      )}
    </form>
  );
}

/** `open` belongs to the shopper once drawn: a pick must never close the group it was made in. */
function useDisclosure(initial: boolean) {
  const [open, setOpen] = useState(initial);
  return { open, onToggle: (event: { currentTarget: HTMLDetailsElement }) => setOpen(event.currentTarget.open) };
}

function Group({ variant, ...props }: { variant: FormVariant; title: string; picked: number; children: ReactNode }) {
  return variant === "top" ? <DropDown {...props} /> : <Section {...props} />;
}

function GroupTitle({ title, picked }: { title: string; picked: number }) {
  return (
    <>
      <span className={cn("text-[15px] font-semibold", HEADING_FONT)}>{title}</span>
      {picked > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-(--sf-brand) px-1.5 text-[11px] font-semibold tabular-nums text-(--sf-brand-ink)">{picked}</span>}
      <ChevronDown className="ms-auto size-4 shrink-0 text-(--sf-muted) transition-transform duration-200 group-open/section:rotate-180 motion-reduce:transition-none" aria-hidden />
    </>
  );
}

/** A collapsible part of the column and of the phone sheet. */
export function Section({ title, picked = 0, children }: { title: string; picked?: number; children: ReactNode }) {
  const disclosure = useDisclosure(true);
  return (
    <details {...disclosure} className="group/section border-t border-(--sf-line)">
      <summary className={cn("flex min-h-12 cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden", SMALL_RADIUS, RING)}>
        <GroupTitle title={title} picked={picked} />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

/** One drop-down of the top bar. The browser keeps one open at a time (`name`); Escape and a click outside close it. */
function DropDown({ title, picked, children }: { title: string; picked: number; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const { open, onToggle } = useDisclosure(false);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) ref.current?.removeAttribute("open");
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const inside = ref.current?.contains(document.activeElement);
      ref.current?.removeAttribute("open");
      if (inside) ref.current?.querySelector("summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <details ref={ref} name="shop-filter" open={open} onToggle={onToggle} className="group/section relative border-t border-(--sf-line) lg:border-0">
      <summary
        className={cn(
          "flex min-h-12 cursor-pointer list-none items-center gap-2 bg-(--sf-paper) lg:min-h-11 lg:border lg:px-4 lg:group-open/section:border-(--sf-ink) [&::-webkit-details-marker]:hidden",
          picked > 0 ? "lg:border-(--sf-brand)" : "lg:border-(--sf-line) lg:hover:border-(--sf-ink)",
          PILL_RADIUS,
          RING,
        )}
      >
        <GroupTitle title={title} picked={picked} />
      </summary>
      <div className="pb-4 lg:absolute lg:start-0 lg:top-[calc(100%+8px)] lg:z-30 lg:max-h-[min(26rem,60vh)] lg:w-72 lg:overflow-y-auto lg:overscroll-contain lg:rounded-[min(var(--sf-radius,14px),14px)] lg:border lg:border-(--sf-line) lg:bg-(--sf-paper) lg:p-4 lg:shadow-[0_16px_40px_-12px_rgb(0_0_0/0.28)]">
        {children}
      </div>
    </details>
  );
}

/** The first choices, and the rest behind "Show more". */
function ChoiceList({ choices, boxes, children }: { choices: FilterChoice[]; boxes?: boolean; children: (choice: FilterChoice) => ReactNode }) {
  // Never a toggle for one choice.
  const short = choices.length > SHORT_LIST + 1 ? choices.slice(0, SHORT_LIST) : choices;
  const rest = choices.slice(short.length);
  const list = boxes ? "flex flex-wrap gap-2" : "flex flex-col";
  return (
    <>
      <div className={list}>{short.map(children)}</div>
      {rest.length > 0 && (
        <ShowMore count={rest.length} startOpen={rest.some((c) => c.checked)}>
          <div className={cn(list, boxes && "pt-2")}>{rest.map(children)}</div>
        </ShowMore>
      )}
    </>
  );
}

/** A details element, so it opens without scripts. */
export function ShowMore({ count, startOpen, children }: { count: number; startOpen: boolean; children: ReactNode }) {
  const t = useTranslations("storefront.shopFilters");
  const { open, onToggle } = useDisclosure(startOpen);
  return (
    // As a flex column, the toggle stays under the choices it opens (older browsers keep it above).
    <details open={open} onToggle={onToggle} className="group/more flex flex-col">
      <summary className={cn("order-last inline-flex min-h-11 w-fit cursor-pointer list-none items-center text-sm font-medium underline decoration-(--sf-muted) underline-offset-4 hover:decoration-current lg:min-h-9 [&::-webkit-details-marker]:hidden", SMALL_RADIUS, RING)}>
        <span className="group-open/more:hidden">{t("showMore", { count })}</span>
        <span className="hidden group-open/more:inline">{t("showLess")}</span>
      </summary>
      {children}
    </details>
  );
}

const ROW = "relative flex min-h-11 cursor-pointer items-center gap-3 text-sm lg:min-h-9";
const COUNT = "ms-auto shrink-0 ps-2 text-xs tabular-nums text-(--sf-muted)";
const ROW_TEXT = "min-w-0 leading-snug break-words peer-checked:font-semibold";

function CheckRow({ type = "checkbox", name, value, label, count, checked }: { type?: "checkbox" | "radio"; name: string; value: string; label: string; count?: number; checked: boolean }) {
  return (
    <label className={ROW}>
      <input type={type} name={name} value={value} defaultChecked={checked} className="peer sr-only" />
      <span
        aria-hidden
        className={cn(
          "grid size-[18px] shrink-0 place-items-center border bg-(--sf-paper) text-transparent transition-colors peer-checked:border-(--sf-brand) peer-checked:bg-(--sf-brand) peer-checked:text-(--sf-brand-ink) motion-reduce:transition-none",
          EDGE,
          type === "radio" ? "rounded-full" : "rounded-[min(var(--sf-radius,4px),4px)]",
          PEER_RING,
        )}
      >
        {type === "radio" ? <span className="size-1.5 rounded-full bg-current" /> : <Check className="size-3" strokeWidth={3.5} />}
      </span>
      <bdi className={ROW_TEXT}>{label}</bdi>
      {count !== undefined && <span className={COUNT}>{count}</span>}
    </label>
  );
}

function SwatchChoice({ choice }: { choice: FilterChoice }) {
  return (
    <label className={ROW}>
      <input type="checkbox" name="color" value={choice.value} defaultChecked={choice.checked} className="peer sr-only" />
      {/* Its edge is mixed from the ink, so white on a white page and black on a dark one both show. */}
      <span
        aria-hidden
        style={choice.hex ? { backgroundColor: choice.hex } : undefined}
        className={cn(
          "size-[22px] shrink-0 rounded-full border transition-shadow peer-checked:shadow-[0_0_0_2px_var(--sf-paper),0_0_0_4px_var(--sf-brand)] motion-reduce:transition-none",
          "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[5px] peer-focus-visible:outline-(--sf-brand)",
          EDGE,
          !choice.hex && "bg-[linear-gradient(135deg,var(--sf-line)_50%,var(--sf-paper)_50%)]",
        )}
      />
      <bdi className={ROW_TEXT}>{choice.label}</bdi>
      <span className={COUNT}>{choice.count}</span>
    </label>
  );
}

function SizeChoice({ choice }: { choice: FilterChoice }) {
  return (
    <label className="relative max-w-full cursor-pointer">
      <input type="checkbox" name="size" value={choice.value} defaultChecked={choice.checked} className="peer sr-only" />
      <span
        className={cn(
          "flex min-h-11 min-w-11 items-center justify-center gap-1.5 border border-(--sf-line) px-3 text-sm font-medium transition-colors hover:border-(--sf-ink) peer-checked:border-(--sf-brand) peer-checked:bg-(--sf-brand) peer-checked:text-(--sf-brand-ink) motion-reduce:transition-none lg:min-h-9 lg:px-2.5",
          "[&>small]:text-(--sf-muted) peer-checked:[&>small]:text-current",
          BOX_RADIUS,
          PEER_RING,
        )}
      >
        <bdi className="min-w-0 break-words">{choice.label}</bdi>
        <small className="text-[11px] font-normal tabular-nums">{choice.count}</small>
      </span>
    </label>
  );
}

function Toggle({ variant, name, label, count, checked }: { variant: FormVariant; name: string; label: string; count: number; checked: boolean }) {
  const row = <CheckRow name={name} value="1" label={label} count={count} checked={checked} />;
  if (variant !== "top") return row;
  return <div className="border-t border-(--sf-line) lg:rounded-[min(var(--sf-radius,22px),22px)] lg:border lg:px-4 lg:hover:border-(--sf-ink) lg:has-checked:border-(--sf-brand) lg:[&>label]:min-h-[42px]">{row}</div>;
}

function PriceFields({ price, currency, locale }: { price: NonNullable<ShopFilterView["price"]>; currency: string; locale: string }) {
  const t = useTranslations("storefront.shopFilters");
  const hint = (value: number | null) => (value === null ? "" : new Intl.NumberFormat(locale.startsWith("ar") ? "ar-EG-u-nu-latn" : "en-EG").format(value));
  const field = (name: "min" | "max", label: string, value: number | null, placeholder: string) => (
    <label className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-xs text-(--sf-muted)">
        {label} ({currency})
      </span>
      {/* 16px on phones: iOS zooms the page into a smaller field. */}
      <input
        type="text"
        inputMode="decimal"
        name={name}
        defaultValue={value ?? ""}
        placeholder={placeholder}
        className={cn("store-field h-11 w-full min-w-0 border bg-(--sf-paper) px-3 text-base tabular-nums text-(--sf-ink) placeholder:text-(--sf-muted) lg:h-10 lg:text-sm", EDGE, BOX_RADIUS, RING)}
      />
    </label>
  );
  return (
    <div className="flex items-end gap-3 px-0.5">
      {field("min", t("priceFrom"), price.from, hint(price.min === null ? null : Math.floor(price.min)))}
      {field("max", t("priceTo"), price.to, hint(price.max === null ? null : Math.ceil(price.max)))}
    </div>
  );
}

// ---------------------------------------------------------- the phone sheet

/**
 * Phones and tablets: the "Filters (2)" button and its sheet. Until scripts run
 * it is a link to the panel in the page, which shows when it is the address's
 * target, so the filters can always be reached.
 */
export function ShopFiltersSheet({ fontClassName, ...form }: ShopFilterFormProps & { fontClassName: string }) {
  const t = useTranslations("storefront.shopFilters");
  const [open, setOpen] = useState(false);
  const hydrated = useHydrated();
  const { picked } = form.view;
  const className = cn("inline-flex h-11 shrink-0 items-center gap-2 border border-(--sf-line) bg-(--sf-paper) px-4 text-sm font-semibold hover:border-(--sf-ink) lg:hidden", PILL_RADIUS, RING);
  const label = (
    <>
      <SlidersHorizontal className="size-4" aria-hidden />
      {picked > 0 ? t("titleCount", { count: picked }) : t("title")}
    </>
  );
  if (!hydrated) {
    return (
      <a href={`#${SHOP_FILTERS_ID}`} className={className}>
        {label}
      </a>
    );
  }
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger className={className}>{label}</SheetTrigger>
      <SheetContent
        side="bottom"
        hideClose
        data-sf-motion="off"
        className={cn(s.tokens, fontClassName, "max-h-[88dvh] gap-0 rounded-t-[min(var(--sf-radius,20px),20px)] border-0 bg-(--sf-paper) text-(--sf-ink) motion-reduce:animate-none lg:hidden")}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-(--sf-line) py-2 ps-5 pe-3">
          <SheetTitle className="text-lg font-bold text-(--sf-ink)">{t("title")}</SheetTitle>
          <SheetDescription className="sr-only">{t("title")}</SheetDescription>
          <SheetClose className={cn("grid size-11 place-items-center rounded-full hover:bg-(--sf-shelf)", RING)} aria-label={t("close")}>
            <X className="size-5" aria-hidden />
          </SheetClose>
        </div>
        <ShopFilterForm {...form} variant="sheet" onApply={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
