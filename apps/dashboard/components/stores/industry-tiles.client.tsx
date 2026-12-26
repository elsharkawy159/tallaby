"use client";

import {
  BookOpen,
  Car,
  Check,
  Coffee,
  CookingPot,
  Download,
  Dumbbell,
  Footprints,
  Gem,
  Gift,
  HeartPulse,
  Laptop,
  PawPrint,
  Shirt,
  ShoppingBasket,
  Smartphone,
  Sofa,
  Sparkles,
  Store,
  ToyBrick,
  type LucideIcon,
} from "lucide-react";
import type { NicheChoice } from "@/lib/stores/niche-choices.lib";
import { cn } from "@/lib/utils";

/** A tile icon per STORE_INDUSTRIES id (UI only); a new industry falls back to Store. */
const INDUSTRY_ICONS: Record<string, LucideIcon> = {
  fashion: Shirt,
  "shoes-bags": Footprints,
  electronics: Laptop,
  "mobile-accessories": Smartphone,
  beauty: Sparkles,
  home: Sofa,
  kitchen: CookingPot,
  food: ShoppingBasket,
  sweets: Coffee,
  kids: ToyBrick,
  sports: Dumbbell,
  jewelry: Gem,
  books: BookOpen,
  health: HeartPulse,
  pets: PawPrint,
  auto: Car,
  handmade: Gift,
  "digital-products": Download,
};

/**
 * The industry as icon tiles, in the look of signup's store step (owner,
 * 2026-11-29: the create-store dialog asks like signup). A single-choice
 * radiogroup; the parent keeps the value. `labelledBy` names the group.
 */
export function IndustryTiles({
  options,
  value,
  disabled,
  labelledBy,
  describedBy,
  onChange,
}: {
  options: NicheChoice[];
  value: string;
  disabled?: boolean;
  labelledBy: string;
  describedBy?: string;
  onChange: (id: string) => void;
}) {
  return (
    <div
      className="grid grid-cols-3 gap-2 sm:grid-cols-4"
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
    >
      {options.map((option) => {
        const selected = value === option.id;
        const Icon = INDUSTRY_ICONS[option.id] ?? Store;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(option.id)}
            className={cn(
              "relative flex min-h-[80px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-(--s-field) bg-(--s-surface) px-1.5 py-2.5 text-center transition-[border-color,background-color,transform] duration-150 active:scale-[0.97] focus-visible:border-(--s-primary) focus-visible:shadow-[0_0_0_4px_var(--s-focus-soft)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100 [@media(hover:hover)]:hover:border-(--tallaby-teal-300)",
              selected && "border-(--s-primary) bg-(--s-hover)",
            )}
          >
            {selected && (
              <span className="absolute end-1.5 top-1.5 grid size-[18px] place-items-center rounded-full bg-(--s-solid) text-(--s-solid-fg)">
                <Check className="size-3" strokeWidth={3} aria-hidden />
              </span>
            )}
            <span
              className={cn(
                "grid size-9 place-items-center rounded-full bg-(--s-fill) text-(--s-primary) transition-colors",
                selected && "bg-(--s-solid) text-(--s-solid-fg)",
              )}
            >
              <Icon className="size-[18px]" strokeWidth={1.75} aria-hidden />
            </span>
            <span className="text-[12px] leading-tight font-semibold text-(--s-text) [text-wrap:balance]">{option.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The niches of the picked industry as single-choice chips, in signup's look. */
export function NicheRadioChips({
  options,
  value,
  disabled,
  labelledBy,
  describedBy,
  onChange,
}: {
  options: NicheChoice[];
  value: string;
  disabled?: boolean;
  labelledBy: string;
  describedBy?: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={labelledBy} aria-describedby={describedBy}>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={value === option.id}
          disabled={disabled}
          onClick={() => onChange(option.id)}
          className={cn(
            "inline-flex h-(--s-h-sm) cursor-pointer items-center rounded-full border border-(--s-field) bg-(--s-surface) px-3.5 text-[13px] font-semibold text-(--s-muted) transition-colors duration-150 hover:border-(--tallaby-teal-300) focus-visible:border-(--s-primary) focus-visible:shadow-[0_0_0_4px_var(--s-focus-soft)] focus-visible:outline-none disabled:opacity-50 max-[600px]:h-10",
            value === option.id && "border-(--s-solid) bg-(--s-solid) text-(--s-solid-fg)",
          )}
        >
          {option.name}
        </button>
      ))}
    </div>
  );
}
