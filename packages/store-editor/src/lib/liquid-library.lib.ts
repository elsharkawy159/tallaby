/**
 * The Liquid section library in Add › Sections (ROADMAP F-146b, spec
 * 2026-12-15-liquid-only-editor-design §5.3). The browser holds cards only
 * (`LiquidLibraryCard`: no kit code); a click or drop asks the host to build
 * the entry's section on the server, then inserts it with the editor command
 * `addLibrarySection`. Pure apart from the host call.
 */
import { LIBRARY_CATEGORIES, normalizeSearch, type LibraryCategoryId } from "@workspace/store-sections/render";
import type { LiquidLibraryCard } from "@workspace/store-sections/liquid-library";
import type { SectionInstance } from "@workspace/store-sections";
import type { EditorAdapter } from "../adapter.types";
import type { EditorErrorKey } from "../editor.dto";

const norm = (text: string) => normalizeSearch(text).trim();

/** Cards whose name (Arabic or English) or category name holds every word of `query`. */
export function filterLibraryCards(cards: readonly LiquidLibraryCard[], query: string): LiquidLibraryCard[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [...cards];
  const categoryNames = new Map(LIBRARY_CATEGORIES.map((c) => [c.id, `${c.name.ar} ${c.name.en}`]));
  return cards.filter((card) => {
    const text = norm(`${card.name.ar ?? ""} ${card.name.en ?? ""} ${categoryNames.get(card.category) ?? ""}`);
    return words.every((word) => text.includes(word));
  });
}

/** The cards in `LIBRARY_CATEGORIES` order, each category's cards in library order; empty categories are left out. */
export function groupLibraryCards(cards: readonly LiquidLibraryCard[]): { category: (typeof LIBRARY_CATEGORIES)[number]; cards: LiquidLibraryCard[] }[] {
  return LIBRARY_CATEGORIES.map((category) => ({ category, cards: cards.filter((card) => card.category === (category.id as LibraryCategoryId)) })).filter(
    (group) => group.cards.length > 0,
  );
}

export type LibraryInsertResult = { ok: true } | { ok: false; error: EditorErrorKey | "notPlaced" };

/**
 * Builds the entry on the host and inserts it (`place`: the page and index of
 * a drop; unset = after the selected section, or at the end). `notPlaced`:
 * built, but the page is full or gone.
 */
export async function insertLibraryEntry(
  build: NonNullable<EditorAdapter["buildLibrarySection"]>,
  insert: (section: SectionInstance, place?: { pageId: string; index: number }) => boolean,
  entryId: string,
  place?: { pageId: string; index: number },
): Promise<LibraryInsertResult> {
  const result = await build(entryId).catch(() => ({ success: false as const, error: "generic" as const }));
  if (!result.success) return { ok: false, error: result.error };
  return insert(result.data.section, place) ? { ok: true } : { ok: false, error: "notPlaced" };
}
