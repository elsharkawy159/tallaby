"use client";

import { useCallback, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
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
  X,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { FormControl, FormLabel } from "@workspace/ui/components/form";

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

/** Tiles shown at once (popular ones, or search results plus the «Use "…"» tile). */
const MAX_TILES = 12;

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

type Tile =
  | { kind: "entry"; key: string; entry: CatalogIndustry }
  /** The seller's own words (the free-text industry). */
  | { kind: "text"; key: string; text: string };

/** What the form holds: an industry id, or `OTHER_INDUSTRY_ID` with the typed words. */
export type IndustryValue = { industry: string; industryOther: string };

/**
 * The signup industry field (owner, 2026-12-01): a search box over the
 * industry catalogue (combobox pattern) above a grid of tiles. Before typing
 * the grid shows the popular industries; while typing it shows the best
 * matches and a «Use "…"» tile that picks the typed words. The picked tile
 * stays first in the grid when the query changes. The full catalogue is
 * loaded only once the seller focuses or types in the box.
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
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [catalog, setCatalog] = useState<readonly CatalogIndustry[] | null>(null);
  /** The picked catalogue entry, kept so its tile can stay pinned whatever the query. */
  const [picked, setPicked] = useState<CatalogIndustry | null>(null);
  const loading = useRef(false);

  const loadCatalog = useCallback(() => {
    if (loading.current) return;
    loading.current = true;
    import("@/lib/stores/industry-catalog.lib")
      .then((module) => setCatalog(module.INDUSTRY_CATALOG))
      .catch(() => {
        // Search then covers the popular tiles only; the next focus tries again.
        loading.current = false;
      });
  }, []);

  const typed = cleanIndustryText(query);
  const searching = normalizeIndustryText(query) !== "";

  const { tiles, matches } = useMemo(() => {
    const source = catalog ?? POPULAR_INDUSTRIES;
    const showTyped = typed.length >= INDUSTRY_TEXT_MIN && !exactIndustry(source, typed);
    const found = searching ? searchIndustries(source, typed, MAX_TILES) : [...POPULAR_INDUSTRIES];
    const list: Tile[] = found.map((entry) => ({ kind: "entry", key: entry.id, entry }));

    // The pick stays visible (first) when the grid no longer has it.
    const pickedEntry = picked && value.industry === picked.id ? picked : null;
    const pickedText = value.industry === OTHER_INDUSTRY_ID && value.industryOther ? value.industryOther : null;
    const pin: Tile | null =
      pickedEntry && !found.some((entry) => entry.id === pickedEntry.id)
        ? { kind: "entry", key: pickedEntry.id, entry: pickedEntry }
        : pickedText && !(showTyped && pickedText === typed)
          ? { kind: "text", key: `text:${pickedText}`, text: pickedText }
          : null;

    const room = MAX_TILES - (pin ? 1 : 0) - (showTyped ? 1 : 0);
    const tiles: Tile[] = [
      ...(pin ? [pin] : []),
      ...list.slice(0, room),
      ...(showTyped ? [{ kind: "text" as const, key: `use:${typed}`, text: typed }] : []),
    ];
    return { tiles, matches: found.length };
  }, [catalog, typed, searching, picked, value.industry, value.industryOther]);

  // Shown (and read out) when the search finds nothing: the «Use "…"» tile is the way on.
  const noMatch = searching && matches === 0 && typed.length >= INDUSTRY_TEXT_MIN;

  const isSelected = (tile: Tile) =>
    tile.kind === "entry"
      ? value.industry === tile.entry.id
      : value.industry === OTHER_INDUSTRY_ID && value.industryOther === tile.text;

  const pick = (tile: Tile) => {
    if (disabled) return;
    if (tile.kind === "entry") {
      setPicked(tile.entry);
      onPick({ industry: tile.entry.id, industryOther: "" });
      return;
    }
    if (isForbiddenIndustry(tile.text)) {
      onNotAllowed();
      return;
    }
    setPicked(null);
    onPick({ industry: OTHER_INDUSTRY_ID, industryOther: tile.text });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (tiles.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((current) => (current < 0 ? (step > 0 ? 0 : tiles.length - 1) : (current + step + tiles.length) % tiles.length));
    } else if (event.key === "Enter") {
      // Enter picks in the box; it never submits the form from here.
      event.preventDefault();
      const tile = tiles[active] ?? (searching ? tiles.find((item) => !isSelected(item)) : undefined);
      if (tile) pick(tile);
    } else if (event.key === "Escape" && query) {
      event.preventDefault();
      setQuery("");
      setActive(-1);
    }
  };

  const optionId = (index: number) => `${listId}-option-${index}`;
  const activeTile = tiles[active];

  return (
    <div className="flex flex-col gap-2">
      {/* The step's title asks the same question on screen. */}
      <FormLabel className="sr-only">{t("industrySearch")}</FormLabel>
      <div className="flex h-11 items-center gap-2 rounded-xl border-[1.5px] border-(--s-field) bg-(--s-surface) ps-3 transition-[border-color,box-shadow] duration-150 focus-within:border-(--s-primary) focus-within:shadow-[0_0_0_4px_var(--s-focus-soft)] has-aria-invalid:border-destructive has-disabled:opacity-60">
        <Search className="size-4 shrink-0 text-(--s-subtle)" aria-hidden />
        <FormControl>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeTile ? optionId(active) : undefined}
            // No autoFocus: on phones the keyboard would cover the tiles.
            autoComplete="off"
            enterKeyHint="search"
            maxLength={INDUSTRY_TEXT_MAX}
            placeholder={t("industrySearchPlaceholder")}
            disabled={disabled}
            value={query}
            onFocus={loadCatalog}
            onChange={(event) => {
              loadCatalog();
              setQuery(event.target.value);
              setActive(-1);
            }}
            onKeyDown={onKeyDown}
            className="h-full min-w-0 flex-1 border-0 bg-transparent text-[14px] text-(--s-text) outline-none placeholder:text-(--s-placeholder)"
          />
        </FormControl>
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActive(-1);
              inputRef.current?.focus();
            }}
            aria-label={t("industrySearchClear")}
            disabled={disabled}
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-(--s-subtle) transition-colors hover:text-(--s-ink)"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>

      <div id={listId} role="listbox" aria-label={t("industryResults")} className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {tiles.map((tile, index) => {
          const selected = isSelected(tile);
          const Icon = tile.kind === "entry" ? ICONS[tile.entry.icon] : PencilLine;
          const label =
            tile.kind === "entry"
              ? locale === "en"
                ? tile.entry.en
                : tile.entry.ar
              : tile.key.startsWith("use:")
                ? t("industryUseTyped", { text: tile.text })
                : tile.text;
          return (
            <div
              key={tile.key}
              id={optionId(index)}
              role="option"
              aria-selected={selected}
              aria-disabled={disabled || undefined}
              onClick={() => pick(tile)}
              onMouseMove={() => active !== index && setActive(index)}
              className={cn(
                "relative flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-(--s-field) bg-(--s-surface) py-1.5 ps-2.5 pe-2 text-start transition-[border-color,background-color] duration-150 select-none motion-reduce:transition-none [@media(hover:hover)]:hover:border-(--tallaby-teal-300)",
                active === index && "border-(--s-primary) shadow-[0_0_0_3px_var(--s-focus-soft)]",
                selected && "border-(--s-primary) bg-(--s-hover)",
                tile.kind === "text" && !selected && "border-dashed",
                disabled && "pointer-events-none opacity-50",
              )}
            >
              <Icon
                className={cn("size-[18px] shrink-0 text-(--s-primary)", selected && "text-(--s-ink)")}
                strokeWidth={1.75}
                aria-hidden
              />
              <span
                className="min-w-0 flex-1 text-[13px] leading-tight font-semibold text-(--s-text) [overflow-wrap:anywhere] line-clamp-2"
                dir={tile.kind === "text" ? "auto" : undefined}
              >
                {label}
              </span>
              {selected && (
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-(--s-solid) text-(--s-solid-fg)">
                  <Check className="size-2.5" strokeWidth={3} aria-hidden />
                </span>
              )}
            </div>
          );
        })}
      </div>
      <p role="status" className={cn("text-xs text-(--s-subtle)", !noMatch && "sr-only")}>
        {noMatch ? t("industryNoResults") : ""}
      </p>
    </div>
  );
}
