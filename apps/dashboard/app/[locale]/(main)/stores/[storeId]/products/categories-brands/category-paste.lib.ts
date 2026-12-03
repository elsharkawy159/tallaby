import { MAX_CATEGORY_DEPTH, categoryParentChain } from "@workspace/lib/store-sites/category-tree";
import { TAXONOMY_MAX_ITEMS, TAXONOMY_NAME_MAX } from "./categories-brands.dto";
import { cleanTaxonomyName, taxonomyNameKey } from "./categories-brands.lib";
import { PASTE_MAX_LINES } from "./category-tree.dto";

/**
 * "Add many" on Products › Categories (ROADMAP.md F-125): a pasted list, one
 * category per line, indented for levels. `parsePastedCategories` reads the
 * text; `planPastedCategories` places it in the store's tree. The page previews
 * with the same plan the server saves.
 */

/** One line: `line` is its number in the text (from 1), `level` 0 for the top of the list. */
export type PastedLine = { line: number; name: string; level: number };

// Invisible direction marks that Arabic text is often copied with (not the joiners, which emoji need).
const DIRECTION_MARKS = /[\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const BULLETS = /^((?:[-–—•*·▪◦]\s*)*)(.*)$/;

/**
 * Two spaces, a tab or a dash is one step in. Only deeper or not deeper than
 * the lines above counts, so a list indented by four spaces or with bullets
 * reads the same, and a line indented too far is one level below the one above.
 */
export function parsePastedCategories(text: string): PastedLine[] {
  const out: PastedLine[] = [];
  /** The steps of each category the current line may sit in. */
  const open: number[] = [];
  text.split(/\r\n|[\r\n\u2028\u2029]/).forEach((raw, index) => {
    const line = raw.replace(DIRECTION_MARKS, "");
    const space = /^\s*/.exec(line)![0];
    const [, bullets, rest] = BULLETS.exec(line.slice(space.length))!;
    const name = cleanTaxonomyName(rest!);
    if (!name) return;
    let width = 0;
    for (const char of space) width += char === "\t" ? 2 : 1;
    const steps = Math.floor(width / 2) + bullets!.replace(/\s/g, "").length;
    while (open.length && open.at(-1)! >= steps) open.pop();
    out.push({ line: index + 1, name, level: open.length });
    open.push(steps);
  });
  return out;
}

export type PasteProblem = "nameTooLong" | "tooDeep";

/** One line of the result: `new`, or already in that place (in the store or higher in the list). */
export type PlannedLine<T extends { name: string; level: number }> = T & {
  isNew: boolean;
  problem: PasteProblem | null;
  /** The category this line is: an existing id, or the index of the line that makes it. */
  ref: string | number;
  /** The place it sits in, the same way; null for a main category. */
  parent: string | number | null;
};

export type PastePlan<T extends { name: string; level: number }> = {
  rows: PlannedLine<T>[];
  newCount: number;
  /** The whole list can't be saved. `notFound`: the category to put it in is gone. */
  error: "tooManyLines" | "limit" | "notFound" | null;
  /** Nothing is wrong and there is something to add. */
  ok: boolean;
};

type ExistingCategory = { id: string; parentId: string | null; name: string; nameAr: string | null };

/** Where each line lands under `parentId` (null: main categories). A name already in that place is used, not doubled. */
export function planPastedCategories<T extends { name: string; level: number }>(
  lines: readonly T[],
  existing: readonly ExistingCategory[],
  parentId: string | null,
): PastePlan<T> {
  const key = (parent: string | number | null, name: string) => JSON.stringify([parent, taxonomyNameKey(name)]);
  const taken = new Map<string, string | number>();
  const take = (parent: string | number | null, name: string, ref: string | number) => {
    const k = key(parent, name);
    if (!taken.has(k)) taken.set(k, ref);
  };
  // Names first, so an exact name wins over another category's Arabic name.
  for (const c of existing) take(c.parentId, c.name, c.id);
  for (const c of existing) if (c.nameAr) take(c.parentId, c.nameAr, c.id);

  const base = parentId === null ? 0 : categoryParentChain(parentId, existing).length;
  /** The category of each open level, the last line's way up. */
  const way: (string | number)[] = [];
  let newCount = 0;
  const rows = lines.map((line, index): PlannedLine<T> => {
    way.length = line.level;
    const parent = line.level === 0 ? parentId : way[line.level - 1]!;
    const found = taken.get(key(parent, line.name));
    const ref = found ?? index;
    if (found === undefined) {
      newCount += 1;
      take(parent, line.name, index);
    }
    way.push(ref);
    const problem = line.name.length > TAXONOMY_NAME_MAX ? "nameTooLong" : base + line.level + 1 > MAX_CATEGORY_DEPTH ? "tooDeep" : null;
    return { ...line, isNew: found === undefined, problem, ref, parent };
  });

  const error =
    parentId !== null && !existing.some((c) => c.id === parentId)
      ? "notFound"
      : lines.length > PASTE_MAX_LINES
        ? "tooManyLines"
        : existing.length + newCount > TAXONOMY_MAX_ITEMS.category
          ? "limit"
          : null;
  return { rows, newCount, error, ok: !error && newCount > 0 && rows.every((r) => !r.problem) };
}
