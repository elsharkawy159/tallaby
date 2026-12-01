/**
 * Searching the signup industry catalogue, and the industries Tallaby can't
 * host (owner, 2026-12-01). Pure and small, so the signup page ships it up
 * front; the catalogue itself is loaded on demand. No React here.
 */
import type { CatalogIndustry } from "./industry-popular.lib";

/** The most characters a typed industry keeps (the server's `industryOther` limit). */
export const INDUSTRY_TEXT_MAX = 60;
/** The fewest characters a typed industry needs. */
export const INDUSTRY_TEXT_MIN = 2;

/**
 * Text as search compares it: lower case, Arabic without tashkeel or tatweel,
 * one form of alef, taa marbuta, alef maqsura and hamza carriers, and only
 * letters and digits split by single spaces.
 */
export function normalizeIndustryText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** The seller's typed industry as it is saved: trimmed, single spaces, at most `INDUSTRY_TEXT_MAX` characters. */
export function cleanIndustryText(value: unknown): string {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, INDUSTRY_TEXT_MAX).trim();
}

const AR_PREFIXES = ["وال", "بال", "فال", "كال", "لل", "ال", "و", "ب"] as const;

/** A normalized Arabic word without a leading article or joined و/ب ("والعطور" → "عطور"), else itself. */
function stripArabicPrefix(word: string): string {
  if (!/^[؀-ۿ]/.test(word)) return word;
  for (const prefix of AR_PREFIXES) {
    // Keep at least 3 letters, so a short word ("بن", "ورد") is never cut.
    if (word.startsWith(prefix) && word.length - prefix.length >= 3) return word.slice(prefix.length);
  }
  return word;
}

// ── Search ──

type IndexedIndustry = {
  entry: CatalogIndustry;
  order: number;
  /** Normalized Arabic and English names. */
  names: string[];
  /** The names without spaces ("هاند ميد" is typed "هاندميد", "t shirts" "tshirts"). */
  compactNames: string[];
  /** Every word of the names, also without an Arabic article. */
  nameWords: string[];
  keywords: string[];
  keywordWords: string[];
};

const words = (text: string) => text.split(" ").filter(Boolean);
const withStripped = (list: string[]) => [...new Set(list.flatMap((w) => [w, stripArabicPrefix(w)]))];

const indexCache = new WeakMap<readonly CatalogIndustry[], IndexedIndustry[]>();

function indexOf(catalog: readonly CatalogIndustry[]): IndexedIndustry[] {
  let index = indexCache.get(catalog);
  if (!index) {
    index = catalog.map((entry, order) => {
      const names = [normalizeIndustryText(entry.ar), normalizeIndustryText(entry.en)];
      const keywords = entry.keywords.map(normalizeIndustryText).filter(Boolean);
      return {
        entry,
        order,
        names,
        compactNames: names.map((name) => name.replace(/ /g, "")),
        nameWords: withStripped(names.flatMap(words)),
        keywords,
        keywordWords: withStripped(keywords.flatMap(words)),
      };
    });
    indexCache.set(catalog, index);
  }
  return index;
}

/**
 * Lower is better: 0 a name starts with it (spaces ignored), 1 a name word
 * does, 2 a keyword does, 3 it is inside a name or keyword (4+ characters,
 * so "ورد" doesn't find "كيبورد").
 */
function score(item: IndexedIndustry, forms: string[]): number | null {
  let best: number | null = null;
  const take = (value: number) => {
    if (best === null || value < best) best = value;
  };
  for (const form of forms) {
    const compact = form.replace(/ /g, "");
    if (item.names.some((name) => name.startsWith(form)) || (compact.length >= 3 && item.compactNames.some((name) => name.startsWith(compact)))) take(0);
    else if (item.nameWords.some((w) => w.startsWith(form)) || item.names.some((name) => name.includes(` ${form}`))) take(1);
    else if (item.keywords.some((k) => k.startsWith(form)) || item.keywordWords.some((w) => w.startsWith(form))) take(2);
    else if (form.length >= 4 && [...item.names, ...item.keywords].some((text) => text.includes(form))) take(3);
  }
  return best;
}

/** The search forms of a query: itself and, for Arabic, without a leading article. */
function queryForms(query: string): string[] {
  const normalized = normalizeIndustryText(query);
  if (!normalized) return [];
  const stripped = words(normalized).map(stripArabicPrefix).join(" ");
  return [...new Set([normalized, stripped])];
}

/**
 * The catalogue entries that match a query, best first: a name that starts
 * with it, then a name word, then a keyword, then a match inside a word
 * (popular entries half a step up, so a broad industry such as "أزياء
 * وملابس" isn't pushed out by narrower names for "ملابس"). Ties keep
 * popular entries first, then catalogue order. Arabic and English
 * both match whatever the page's language.
 */
export function searchIndustries(catalog: readonly CatalogIndustry[], query: string, limit = 12): CatalogIndustry[] {
  const forms = queryForms(query);
  if (forms.length === 0) return [];
  return indexOf(catalog)
    .map((item) => {
      const found = score(item, forms);
      return { item, score: found === null ? null : found - (item.entry.popular ? 0.5 : 0) };
    })
    .filter((hit): hit is { item: IndexedIndustry; score: number } => hit.score !== null)
    .sort(
      (a, b) =>
        a.score - b.score ||
        Number(Boolean(b.item.entry.popular)) - Number(Boolean(a.item.entry.popular)) ||
        a.item.order - b.item.order,
    )
    .slice(0, limit)
    .map((hit) => hit.item.entry);
}

/** The entry whose Arabic or English name is exactly the query (after normalizing), if any. */
export function exactIndustry(catalog: readonly CatalogIndustry[], query: string): CatalogIndustry | null {
  const forms = queryForms(query);
  return indexOf(catalog).find((item) => item.names.some((name) => forms.includes(name)))?.entry ?? null;
}

// ── What Tallaby can't host ──

/**
 * Industries a Tallaby store can't sell (owner, 2026-12-01): drugs, alcohol,
 * tobacco and vapes (shisha too: it is tobacco), gambling and betting,
 * adult content and sex toys, dating and escorts, weapons and ammunition,
 * pork, magic and fortune-telling, interest-based loans. Normalized; a
 * single word matches a whole word of the text (also without an Arabic
 * article), a phrase matches whole words in a row. Innocent words that only
 * contain one of these ("أحمر خمري", "unisex", "قلم رصاص") never match,
 * and words with innocent uses are left out ("gun": glue and massage guns;
 * "مسدس": glue guns; "escort": a car model; "سحر": a name).
 */
const FORBIDDEN_TERMS: readonly string[] = [
  // Drugs
  "مخدرات", "مخدر", "حشيش", "بانجو", "ماريجوانا", "كوكايين", "هيروين", "ترامادول", "استروكس", "شابو", "كريستال ميث",
  "drugs", "narcotics", "cannabis", "marijuana", "hashish", "cocaine", "heroin", "meth", "cbd", "thc", "kratom", "psychedelics", "magic mushrooms", "weed shop",
  // Alcohol
  "خمور", "خمر", "خمره", "نبيذ", "فودكا", "ويسكي", "كحوليات", "مشروبات كحوليه", "بيره كحوليه",
  "alcohol", "alcoholic", "liquor", "liquors", "wine", "wines", "beer", "beers", "vodka", "whisky", "whiskey", "brewery", "winery", "spirits shop",
  // Tobacco, vapes, shisha
  "سجائر", "سيجاره", "سيجار", "تبغ", "تمباك", "معسل", "شيشه", "ارجيله", "نرجيله", "فيب", "فيبات", "سيجاره الكترونيه", "ليكويد فيب",
  "tobacco", "cigarette", "cigarettes", "cigar", "cigars", "vape", "vapes", "vaping", "e cigarette", "e cigarettes", "e liquid", "hookah", "shisha", "nargile", "narghile",
  // Gambling and betting
  "قمار", "مراهنات", "مراهنه", "رهان", "رهانات", "كازينو", "يانصيب", "بوكر",
  "gambling", "casino", "casinos", "betting", "bets", "sportsbook", "lottery", "poker",
  // Adult content, sex toys, dating, escorts
  "سكس", "اباحي", "اباحيه", "العاب جنسيه", "منتجات جنسيه", "ادوات جنسيه", "مقويات جنسيه", "منشطات جنسيه", "مواعده", "تعارف", "مرافقات",
  "sex", "sexy", "sex toys", "sex toy", "porn", "porno", "xxx", "erotic", "adult toys", "adult content", "adult videos", "escort service", "escorts", "dating",
  // Weapons and ammunition
  "اسلحه", "سلاح", "اسلحه ناريه", "ذخيره", "ذخائر", "خرطوش",
  "weapon", "weapons", "firearm", "firearms", "ammo", "ammunition", "rifle", "rifles", "gun shop", "gun store",
  // Pork
  "خنزير", "لحم خنزير", "pork", "bacon",
  // Magic and fortune-telling
  "سحر اسود", "اعمال سحر", "فك سحر", "شعوذه", "دجل", "تاروت", "قراءه الطالع", "قراءه الفنجان",
  "tarot", "witchcraft", "black magic", "magic spells", "fortune telling", "psychic",
  // Interest-based loans
  "قروض", "قرض", "ربا", "سلفه بفائده", "loans", "payday loans", "loan shark",
];

const FORBIDDEN = FORBIDDEN_TERMS.map(normalizeIndustryText);

/** True when the text names an industry Tallaby can't host (`FORBIDDEN_TERMS`). */
export function isForbiddenIndustry(text: string): boolean {
  const raw = words(normalizeIndustryText(text));
  if (raw.length === 0) return false;
  const stripped = raw.map(stripArabicPrefix);
  const lines = [` ${raw.join(" ")} `, ` ${stripped.join(" ")} `];
  return FORBIDDEN.some((term) => lines.some((line) => line.includes(` ${term} `)));
}
