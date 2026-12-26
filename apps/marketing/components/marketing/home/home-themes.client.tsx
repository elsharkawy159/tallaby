"use client";

import * as React from "react";
import type { PreviewShot } from "@workspace/store-sections/template-preview";
import { cn } from "@workspace/ui/lib/utils";
import { TemplateThumb } from "@/components/marketing/templates/template-thumb";
import { HOME_SLIDE } from "./home-card";

/** One theme card, with every string already resolved on the server. */
export type HomeThemeCard = {
  id: string;
  href: string;
  name: string;
  tag: string;
  linkLabel: string;
  badge: string | null;
  shot: PreviewShot | null;
  liveSrc: string;
};

/** A filter chip and the cards it shows. */
export type HomeThemeFilter = { id: string; label: string; cardIds: string[] };

/** Three across the 1320 px content from 1081 px, two from 901 px, one wide slide below. */
const SIZES = "(min-width: 1081px) calc((min(100vw, 1400px) - 120px) / 3), (min-width: 901px) calc(50vw - 36px), min(87vw, 380px)";

/** The home page's themes: filter chips, then a grid (a swiping row on phones). Each card is one link to its theme's page. */
export function HomeThemes({ cards, filters, label }: { cards: HomeThemeCard[]; filters: HomeThemeFilter[]; label: string }) {
  const [selected, setSelected] = React.useState(filters[0]?.id);
  const byId = React.useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const shown = (filters.find((filter) => filter.id === selected) ?? filters[0])?.cardIds ?? [];

  return (
    <>
      {filters.length > 1 ? (
        <div role="group" aria-label={label} className="mb-[30px] flex flex-wrap justify-center gap-2 max-[901px]:mb-3">
          {filters.map((filter) => {
            const active = filter.id === selected;
            return (
              <button
                key={filter.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelected(filter.id)}
                className={cn(
                  "h-11 rounded-full border px-5 text-sm font-semibold transition-colors",
                  active ? "border-teal-700 bg-teal-700 text-white" : "border-line bg-surface text-ink-900 hover:border-line-strong hover:bg-tint",
                )}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {/* A new key per filter starts the phone's row from its first card. */}
      <div key={selected} className={cn(HOME_SLIDE, "gap-x-5 gap-y-7 min-[901px]:grid-cols-2 min-[1081px]:grid-cols-3")}>
        {shown.map((id) => {
          const card = byId.get(id);
          if (!card) return null;
          return (
            <a
              key={card.id}
              href={card.href}
              aria-label={card.linkLabel}
              className="tpl-shot-trigger group/card block min-w-0 rounded-[20px] outline-none hover:no-underline focus-visible:ring-[3px] focus-visible:ring-teal-500 focus-visible:ring-offset-4 focus-visible:ring-offset-(--page)"
            >
              <TemplateThumb
                // The desktop screenshot on phones too: the frame is landscape.
                shot={card.shot ? { ...card.shot, mobile: undefined } : null}
                liveSrc={card.liveSrc}
                sizes={SIZES}
                className="aspect-[1.08] rounded-[20px] border border-line bg-tint shadow-soft transition-shadow duration-300 group-hover/card:shadow-raise"
              />
              <span className="mt-3.5 flex items-baseline gap-2.5 px-0.5">
                <strong className="truncate text-[17px] font-bold text-ink-900">{card.name}</strong>
                <span className="flex-none text-sm text-ink-500">{card.tag}</span>
                {card.badge ? <span className="ms-auto flex-none text-sm font-bold text-ok">{card.badge}</span> : null}
              </span>
            </a>
          );
        })}
      </div>
    </>
  );
}
