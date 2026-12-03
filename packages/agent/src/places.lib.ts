import { normalizePlaceText, searchPlaces, EGYPT, type Place } from "@workspace/lib/places";

/**
 * Place names from the model → place keys, matched in code (docs/ai.md rules
 * 1–2: no place list in the prompt). Only an exact name or alias match counts;
 * anything else is returned as unmatched for the confirm card. Groupings
 * sellers write ("كل مصر", "باقي المحافظات") map to `EG`.
 */

const ALL_EGYPT = new Set(
  [
    "egypt", "all egypt", "all of egypt", "everywhere", "nationwide", "all governorates", "rest of egypt", "other governorates",
    "مصر", "كل مصر", "مصر كلها", "كل المحافظات", "جميع المحافظات", "باقي المحافظات", "بقية المحافظات", "باقي مصر", "الجمهورية",
  ].map(normalizePlaceText),
);

export type PlaceMatch = { keys: string[]; matched: { name: string; key: string }[]; unmatched: string[] };

const withoutArticle = (text: string) => text.replace(/^(ال|el |al )/, "");

/** The place with exactly this name or alias, inside `within` when given. */
function exactPlace(name: string, within: string | undefined): Place | null {
  const n = normalizePlaceText(name);
  const [best] = searchPlaces(name, { limit: 1, within });
  const exact =
    best &&
    [best.nameAr, best.nameEn, ...(best.aliases ?? [])].some((term) => {
      const t = normalizePlaceText(term);
      return t === n || t === withoutArticle(n) || n === withoutArticle(t);
    });
  return exact ? best : null;
}

/** "Nasr City · Cairo", the way `placeLabel` writes a place with its parent. */
function labelledPlace(name: string): Place | null {
  const [child, parent, ...rest] = name.split(" · ");
  if (!child || !parent || rest.length > 0) return null;
  const within = exactPlace(parent, undefined);
  return within && exactPlace(child, within.key);
}

/** `anywhere` (the MCP tools): places of every country, and labels such as "Nasr City · Cairo". Without it, names in Egypt only. */
export function matchPlaceNames(names: readonly string[], { anywhere = false }: { anywhere?: boolean } = {}): PlaceMatch {
  const keys: string[] = [];
  const matched: PlaceMatch["matched"] = [];
  const unmatched: string[] = [];
  for (const raw of names) {
    const name = raw.trim().slice(0, 80);
    const n = normalizePlaceText(name);
    if (!n) continue;
    const place = ALL_EGYPT.has(n) ? { key: EGYPT } : anywhere ? (labelledPlace(name) ?? exactPlace(name, undefined)) : exactPlace(name, EGYPT);
    if (!place) unmatched.push(name);
    else if (!keys.includes(place.key)) {
      keys.push(place.key);
      matched.push({ name, key: place.key });
    }
  }
  return { keys, matched, unmatched };
}
