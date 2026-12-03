"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  Baby,
  Beef,
  Bike,
  Book,
  Briefcase,
  Brush,
  Cake,
  Camera,
  Car,
  Check,
  ChevronDown,
  Citrus,
  Coffee,
  Cookie,
  CookingPot,
  Croissant,
  Download,
  Droplets,
  Dumbbell,
  Factory,
  Fish,
  Flame,
  Flower2,
  Footprints,
  Gamepad2,
  Gem,
  Gift,
  Glasses,
  GraduationCap,
  Hammer,
  Handbag,
  HardHat,
  Headphones,
  HeartPulse,
  House,
  Lamp,
  Laptop,
  Leaf,
  Luggage,
  Milk,
  Moon,
  Music,
  Package,
  Palette,
  PawPrint,
  PenTool,
  Plane,
  Plug,
  Printer,
  Puzzle,
  Scissors,
  Search,
  ShoppingBasket,
  Shirt,
  Smartphone,
  Sofa,
  Soup,
  Sparkles,
  Sprout,
  Stethoscope,
  Store,
  Tent,
  ToyBrick,
  Tractor,
  Trophy,
  Truck,
  Tv,
  Watch,
  Wheat,
  Wrench,
  BedDouble,
  PencilLine,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { FormControl, FormLabel } from "@workspace/ui/components/form";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";

import { OTHER_INDUSTRY_ID } from "@/lib/stores/industries.lib";
import { POPULAR_INDUSTRIES, type CatalogIndustry, type IndustryIconName } from "@/lib/stores/industry-popular.lib";
import {
  INDUSTRY_TEXT_MAX,
  INDUSTRY_TEXT_MIN,
  cleanIndustryText,
  exactIndustry,
  isForbiddenIndustry,
  normalizeIndustryText,
  searchIndustries,
} from "@/lib/stores/industry-search.lib";
import { cn } from "@/lib/utils";
import { AUTH_INPUT_BOX } from "../login/auth-ui";

/** Search results shown at once. */
const MAX_RESULTS = 30;

const ICONS: Record<IndustryIconName, LucideIcon> = {
  store: Store, shirt: Shirt, footprints: Footprints, handbag: Handbag, luggage: Luggage, gem: Gem, watch: Watch,
  glasses: Glasses, sparkles: Sparkles, droplets: Droplets, flame: Flame, brush: Brush, "heart-pulse": HeartPulse,
  stethoscope: Stethoscope, laptop: Laptop, smartphone: Smartphone, headphones: Headphones, gamepad: Gamepad2, tv: Tv,
  camera: Camera, plug: Plug, printer: Printer, sofa: Sofa, lamp: Lamp, bed: BedDouble, house: House, moon: Moon,
  kitchen: CookingPot, coffee: Coffee, basket: ShoppingBasket, beef: Beef, fish: Fish, milk: Milk, croissant: Croissant,
  cake: Cake, cookie: Cookie, citrus: Citrus, wheat: Wheat, soup: Soup, toy: ToyBrick, baby: Baby, puzzle: Puzzle,
  dumbbell: Dumbbell, bike: Bike, tent: Tent, trophy: Trophy, book: Book, pen: PenTool, palette: Palette, paw: PawPrint,
  car: Car, gift: Gift, flower: Flower2, scissors: Scissors, download: Download, graduation: GraduationCap,
  briefcase: Briefcase, package: Package, truck: Truck, wrench: Wrench, hammer: Hammer, hardhat: HardHat,
  factory: Factory, sprout: Sprout, tractor: Tractor, music: Music, plane: Plane, leaf: Leaf,
};

type Option =
  | { kind: "entry"; key: string; entry: CatalogIndustry }
  /** The seller's own words (the free-text industry). */
  | { kind: "text"; key: string; text: string };

/** What the form holds: an industry id, or `OTHER_INDUSTRY_ID` with the typed words. */
export type IndustryValue = { industry: string; industryOther: string };

/**
 * The signup industry dropdown (owner, 2026-12-03): a field that opens a list
 * with a search box on top (combobox pattern). Before typing it lists every
 * industry, popular ones first; while typing, the best matches and a
 * «Use "…"» row that picks the typed words. The full catalogue is loaded only
 * once the list opens.
 *
 * Render it inside a react-hook-form FormItem (it uses FormLabel and FormControl).
 */
export function IndustryPicker({
  value,
  onPick,
  onNotAllowed,
  disabled,
  locale,
}: {
  value: IndustryValue;
  onPick: (value: IndustryValue) => void;
  /** The typed words name an industry Tallaby can't host. */
  onNotAllowed: () => void;
  disabled?: boolean;
  locale: string;
}) {
  const t = useTranslations("signup");
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [catalog, setCatalog] = useState<readonly CatalogIndustry[]>(POPULAR_INDUSTRIES);
  const loading = useRef(false);

  const loadCatalog = () => {
    if (loading.current) return;
    loading.current = true;
    import("@/lib/stores/industry-catalog.lib")
      .then((module) => setCatalog(module.INDUSTRY_CATALOG))
      .catch(() => {
        // The list then covers the popular industries only; the next opening tries again.
        loading.current = false;
      });
  };

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    setQuery("");
    setActive(-1);
    if (next) loadCatalog();
  };

  const nameOf = (entry: CatalogIndustry) => (locale === "en" ? entry.en : entry.ar);
  const typed = cleanIndustryText(query);

  const { options, matches } = useMemo(() => {
    const searching = normalizeIndustryText(typed) !== "";
    const found = searching ? searchIndustries(catalog, typed, MAX_RESULTS) : catalog;
    const showTyped = typed.length >= INDUSTRY_TEXT_MIN && !exactIndustry(catalog, typed);
    const options: Option[] = found.map((entry) => ({ kind: "entry", key: entry.id, entry }));
    if (showTyped) options.push({ kind: "text", key: "typed", text: typed });
    return { options, matches: found.length };
  }, [catalog, typed]);

  // Shown (and read out) when the search finds nothing: the «Use "…"» row is the way on.
  const noMatch = matches === 0 && typed.length >= INDUSTRY_TEXT_MIN;

  const picked = catalog.find((entry) => entry.id === value.industry);
  const pickedLabel = picked ? nameOf(picked) : value.industry === OTHER_INDUSTRY_ID ? value.industryOther : "";

  const isSelected = (option: Option) =>
    option.kind === "entry"
      ? value.industry === option.entry.id
      : value.industry === OTHER_INDUSTRY_ID && value.industryOther === option.text;

  const pick = (option: Option) => {
    if (option.kind === "entry") onPick({ industry: option.entry.id, industryOther: "" });
    else if (isForbiddenIndustry(option.text)) onNotAllowed();
    else onPick({ industry: OTHER_INDUSTRY_ID, industryOther: option.text });
    onOpenChange(false);
  };

  const optionId = (index: number) => `${listId}-option-${index}`;

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (options.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = active < 0 ? (step > 0 ? 0 : options.length - 1) : (active + step + options.length) % options.length;
      setActive(next);
      listRef.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter") {
      // Enter picks in the list; it never submits the form from here.
      event.preventDefault();
      const option = options[active] ?? (typed ? options[0] : undefined);
      if (option) pick(option);
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <FormLabel className="text-[13px] font-bold text-(--s-text)">{t("industry")}</FormLabel>
      <PopoverTrigger asChild>
        <FormControl>
          <button
            type="button"
            disabled={disabled}
            className={cn(
              AUTH_INPUT_BOX,
              "w-full cursor-pointer gap-2 px-3.5 text-start text-[15px] text-(--s-text) outline-none focus-visible:border-(--s-primary) focus-visible:shadow-[0_0_0_4px_var(--s-focus-soft)] disabled:opacity-60 aria-invalid:border-destructive data-[state=open]:border-(--s-primary)",
            )}
          >
            <span className={cn("min-w-0 flex-1 truncate", !pickedLabel && "text-(--s-placeholder)")}>
              {pickedLabel || t("industryPlaceholder")}
            </span>
            <ChevronDown
              className={cn("size-[18px] shrink-0 text-(--s-subtle) transition-transform motion-reduce:transition-none", open && "rotate-180")}
              aria-hidden
            />
          </button>
        </FormControl>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={t("industry")}
        className="flex max-h-[min(340px,var(--radix-popover-content-available-height))] w-(--radix-popover-trigger-width) flex-col overflow-hidden p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          // On phones the keyboard would cover the list, so the box waits for a tap.
          if (!window.matchMedia("(pointer: coarse)").matches) inputRef.current?.focus();
        }}
      >
        <div className="flex h-11 shrink-0 items-center gap-2 border-b border-(--s-line) px-3">
          <Search className="size-4 shrink-0 text-(--s-subtle)" aria-hidden />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={options[active] ? optionId(active) : undefined}
            aria-label={t("industrySearchPlaceholder")}
            autoComplete="off"
            enterKeyHint="search"
            maxLength={INDUSTRY_TEXT_MAX}
            placeholder={t("industrySearchPlaceholder")}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(-1);
              listRef.current?.scrollTo({ top: 0 });
            }}
            onKeyDown={onKeyDown}
            // 16px on phones, so iOS doesn't zoom in.
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-base text-(--s-text) outline-none placeholder:text-(--s-placeholder) md:text-sm"
          />
        </div>
        <p role="status" className={cn("px-3 pt-2.5 text-xs text-(--s-subtle)", !noMatch && "sr-only")}>
          {noMatch ? t("industryNoResults") : ""}
        </p>
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={t("industry")}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
        >
          {options.map((option, index) => {
            const selected = isSelected(option);
            const Icon = option.kind === "entry" ? ICONS[option.entry.icon] : PencilLine;
            return (
              <div
                key={option.key}
                id={optionId(index)}
                role="option"
                aria-selected={selected}
                onClick={() => pick(option)}
                onMouseMove={() => active !== index && setActive(index)}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm text-(--s-text) select-none",
                  (active === index || selected) && "bg-(--s-hover)",
                  selected && "font-semibold",
                )}
              >
                <Icon className="size-[18px] shrink-0 text-(--s-primary)" strokeWidth={1.75} aria-hidden />
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                  {option.kind === "entry" ? nameOf(option.entry) : t("industryUseTyped", { text: option.text })}
                </span>
                {selected && <Check className="size-4 shrink-0 text-(--s-primary)" aria-hidden />}
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
