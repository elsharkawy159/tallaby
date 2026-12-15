"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useDraggable } from "@dnd-kit/core";
import { toast } from "sonner";
import { BadgeCheck, Loader2, Plus, Search, Sparkles, X } from "lucide-react";
import { useStore } from "zustand";
import type { LiquidLibraryCard } from "@workspace/store-sections/liquid-library";
import { LIBRARY_CATEGORIES } from "@workspace/store-sections/render";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { cn } from "@workspace/ui/lib/utils";
import { useEditorAdapter } from "../../adapter.client";
import type { EditorAdapter } from "../../adapter.types";
import { useDragData } from "../../dnd/editor-dnd.client";
import type { EditorCommands } from "../../lib/editor-commands.lib";
import { LIBRARY_ICONS } from "../../lib/editor-icons.lib";
import { agentChatOf } from "../../lib/editor-agent-chat.lib";
import { filterLibraryCards, groupLibraryCards, insertLibraryEntry, recommendedCards, type EditorLibraryCard } from "../../lib/liquid-library.lib";
import type { EditorStore } from "../../state/editor.store";
import { MyBlocks, matchingBlocks } from "../../blocks/my-blocks.client";
import { useCodeBlocks } from "../../blocks/code-blocks.client";
import { CategoryGroup } from "./section-library.client";

const pick = (value: { ar?: string; en?: string }, locale: string) => (locale === "en" ? value.en : value.ar) || value.ar || value.en || "";

/**
 * Add › Sections with the Liquid library on (ROADMAP F-146b, the
 * `liquid_library` switch): only Liquid kit sections, grouped in the library's
 * category order. Search finds a section by its name, category or keywords in
 * Arabic or English (`filterLibraryCards`); with no search, a short
 * "recommended" list for the store's industry comes first
 * (`recommendedCards`). A card shows its picture (made by
 * `liquid-library-shots.mjs`), or its category icon and name until one
 * exists. Click adds it after the selected section (or at the end), drag
 * places it where it is dropped; either way the host builds it on the server
 * and the new section is selected. Old tree sections already on the page are
 * not touched. On a phone (`compact`, F-147h) the recommended list is always
 * open, two cards a row, with every category folded under it, so adding a
 * section takes the Add button and one tap on a card.
 */
export function LiquidLibrary({
  store,
  cards,
  build,
  commands,
  uiLocale,
  compact = false,
}: {
  store: EditorStore;
  cards: readonly EditorLibraryCard[];
  build: NonNullable<EditorAdapter["buildLibrarySection"]>;
  commands: EditorCommands;
  uiLocale: string;
  /** Phones and small tablets (the Add sheet). */
  compact?: boolean;
}) {
  const t = useTranslations("storeEditor.add.library");
  const tErrors = useTranslations("storeEditor.errors");
  const tDnd = useTranslations("storeEditor.dnd");
  const hasAgent = Boolean(useEditorAdapter().agent);
  const industry = useStore(store, (s) => s.industry);
  const pageSections = useStore(store, (s) => (s.pages.find((p) => p.id === s.activePageId) ?? s.pages[0])?.content.sections);
  const [query, setQuery] = useState("");
  const groups = useMemo(() => groupLibraryCards(filterLibraryCards(cards, query)), [cards, query]);
  const recommended = useMemo(() => recommendedCards(cards, { industry, pageSections }), [cards, industry, pageSections]);
  // One group open at a time: the recommended list to start with, else the first category.
  const [open, setOpen] = useState<string | null>(() => (recommended.cards.length ? RECOMMENDED : (groupLibraryCards(cards)[0]?.category.id ?? null)));
  const [busy, setBusy] = useState<string | null>(null);
  const searching = query.trim() !== "";
  const ownBlocks = matchingBlocks(useCodeBlocks().blocks?.state.items ?? [], query);
  const iconOf = (card: LiquidLibraryCard) => LIBRARY_CATEGORIES.find((c) => c.id === card.category)?.icon ?? "layout-grid";

  const add = async (card: LiquidLibraryCard) => {
    // One build at a time, so a double click doesn't add the section twice.
    if (busy) return;
    setBusy(card.id);
    try {
      const result = await insertLibraryEntry(build, commands.addLibrarySection, card.id);
      if (!result.ok) toast.error(result.error === "notPlaced" ? tDnd("limit") : tErrors(result.error));
    } finally {
      setBusy(null);
    }
  };
  const toggle = (id: string) => setOpen((current) => (current === id ? null : id));
  const recommendedTitle = t(recommended.industryMatched ? "recommended" : "starter");
  const recommendedList = (
    <ul className={compact ? "grid grid-cols-2 gap-x-3 gap-y-4" : "space-y-4"} data-recommended>
      {recommended.cards.map((card) => (
        <LiquidCard key={card.id} card={card} icon={iconOf(card)} uiLocale={uiLocale} busy={busy === card.id} compact={compact} onAdd={() => void add(card)} />
      ))}
    </ul>
  );
  const askAi = () => agentChatOf(store).setOpen(true);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-b p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Escape clears the search first; a second Escape goes on to the editor.
              if (e.key === "Escape" && query) {
                e.preventDefault();
                e.stopPropagation();
                setQuery("");
              }
            }}
            placeholder={t("search")}
            className="ps-8 pe-8 [&::-webkit-search-cancel-button]:hidden"
            aria-label={t("search")}
            maxLength={200}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label={t("clearSearch")}
              className="absolute end-1.5 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3" data-liquid-library>
        <MyBlocks query={query} onInsert={commands.insertBlock} />
        {!searching && recommended.cards.length > 0 && (
          compact ? (
            // Phones (F-147h): always open, two a row, never folded by opening a category.
            <section className="border-b pb-4" data-recommended-phone>
              <h3 className="flex items-center gap-2.5 py-3 text-sm font-medium text-foreground/90">
                <BadgeCheck className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                {recommendedTitle}
              </h3>
              {recommendedList}
            </section>
          ) : (
            <CategoryGroup
              category={{ id: RECOMMENDED, icon: "badge-check", name: { ar: recommendedTitle, en: recommendedTitle } }}
              uiLocale={uiLocale}
              open={open === RECOMMENDED}
              onToggle={() => toggle(RECOMMENDED)}
            >
              {recommendedList}
            </CategoryGroup>
          )
        )}
        {groups.length === 0 ? (
          ownBlocks.length > 0 ? null : (
            <div className="flex flex-col items-center gap-3 px-6 py-12 text-center" role="status">
              <p className="text-sm text-muted-foreground">{t("noMatch")}</p>
              {hasAgent && <p className="text-xs text-muted-foreground">{t("askAiHint")}</p>}
              <div className="flex flex-wrap justify-center gap-2">
                {hasAgent && (
                  <Button type="button" variant="outline" size="sm" onClick={askAi}>
                    <Sparkles className="size-3.5" aria-hidden />
                    {t("askAi")}
                  </Button>
                )}
                <Button type="button" variant="ghost" size="sm" onClick={() => setQuery("")}>
                  {t("clearSearch")}
                </Button>
              </div>
            </div>
          )
        ) : (
          groups.map(({ category, cards: inCategory }) => (
            <CategoryGroup
              key={category.id}
              category={category}
              uiLocale={uiLocale}
              open={searching || open === category.id}
              onToggle={() => toggle(category.id)}
            >
              <ul className="space-y-4">
                {inCategory.map((card) => (
                  <LiquidCard key={card.id} card={card} icon={category.icon} uiLocale={uiLocale} busy={busy === card.id} compact={compact} onAdd={() => void add(card)} />
                ))}
              </ul>
            </CategoryGroup>
          ))
        )}
      </div>
    </div>
  );
}

/** The open-group key of the recommended list (never a category id). */
const RECOMMENDED = "recommended";

/** One entry: its picture (or a placeholder), its name; click adds it, drag places it. */
function LiquidCard({
  card,
  icon,
  uiLocale,
  busy,
  compact = false,
  onAdd,
}: {
  card: LiquidLibraryCard;
  icon: string;
  uiLocale: string;
  busy: boolean;
  /** Phones: there is no hover, so the Add badge always shows (a tap adds). */
  compact?: boolean;
  onAdd: () => void;
}) {
  const t = useTranslations("storeEditor.add");
  const label = pick(card.name, uiLocale);
  const data = useDragData({ kind: "library", entryId: card.id }, label);
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: `liquid:${card.id}`, data });
  const { onKeyDown: _keyboard, ...pointer } = listeners ?? {};
  void _keyboard;
  return (
    <li className="group/card relative min-w-0">
      <button
        ref={setNodeRef}
        type="button"
        {...attributes}
        {...pointer}
        onClick={onAdd}
        aria-busy={busy}
        aria-label={`${label}. ${t("library.add")}`}
        title={t("dragHint")}
        data-entry-id={card.id}
        className={cn(
          "flex w-full cursor-grab flex-col gap-2 rounded-lg text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 active:cursor-grabbing",
          isDragging && "opacity-50",
        )}
      >
        <span
          data-drag-preview
          className="relative block overflow-hidden rounded-md border bg-muted/30 transition-[border-color,box-shadow] group-hover/card:border-foreground/30 group-hover/card:shadow-sm"
        >
          <CardPicture src={card.thumbnail} icon={icon} label={label} />
          <span
            className={cn(
              "pointer-events-none absolute inset-x-2 bottom-2 flex justify-center transition-opacity motion-reduce:transition-none",
              !busy && !compact && "opacity-0 group-hover/card:opacity-100 group-focus-within/card:opacity-100",
            )}
          >
            <span className="inline-flex items-center gap-1 rounded-md bg-foreground px-2 py-1 text-[11px] font-medium text-background shadow-sm">
              {busy ? <Loader2 className="size-3 animate-spin motion-reduce:animate-none" aria-hidden /> : <Plus className="size-3" aria-hidden />}
              {busy ? t("library.adding") : t("library.add")}
            </span>
          </span>
        </span>
        <span className="block truncate px-0.5 text-center text-[13px] font-medium leading-snug">{label}</span>
      </button>
    </li>
  );
}

/**
 * The card's picture. Until it has loaded (and for good when the file is
 * missing) a calm placeholder shows the category icon and the name, never a
 * broken image.
 */
export function CardPicture({ src, icon, label }: { src: string; icon: string; label: string }) {
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    // A cached picture may finish before hydration and never fire onLoad.
    const img = ref.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? "ok" : "missing");
  }, [src]);
  const Icon = LIBRARY_ICONS[icon] ?? LIBRARY_ICONS["layout-grid"]!;
  return (
    <span className="relative block aspect-[16/10] w-full">
      {state !== "ok" && (
        <span data-placeholder className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-b from-muted/40 to-muted/80 px-4 text-center">
          <Icon className="size-6 text-muted-foreground/70" aria-hidden />
          <span className="line-clamp-2 text-xs text-muted-foreground">{label}</span>
        </span>
      )}
      {state !== "missing" && (
        // eslint-disable-next-line @next/next/no-img-element -- a static picture from the host's public folder
        <img
          ref={ref}
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setState("ok")}
          onError={() => setState("missing")}
          className={cn("absolute inset-0 size-full object-cover object-top transition-opacity motion-reduce:transition-none", state === "ok" ? "opacity-100" : "opacity-0")}
        />
      )}
    </span>
  );
}
