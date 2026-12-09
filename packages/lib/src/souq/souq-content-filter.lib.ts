/**
 * Tallaby Souq's content filter (ROADMAP.md F-118j, owner 2026-12-09): adult
 * (+18) products and haram products (alcohol, pork) are never listed on Souq.
 * Some stores file such products under innocent categories, so product TITLES
 * are checked, not only the category.
 *
 * These lists are the single source. The catalog SQL (`souqContentFlagSql` in
 * souq-sql.server.ts) uses the regex strings built here, and `souqContentFlag`
 * below is the same rule in JS (for tests and pure callers). Terms are written
 * already normalized like `normalizeArabicSearch` (lowercase, أإآٱ→ا, ة→ه,
 * ى→ي, no tashkeel or tatweel) and hold only Arabic letters, a-z and spaces, so
 * they go into SQL as constants with nothing to escape (`assertSafeTerms`).
 *
 * Deliberately NOT listed (false positives seen on production, 2026-12-09):
 * English "vibrator" (concrete vibrators), Arabic هزاز alone (كرسي هزاز, a
 * rocking chair), "wine" (wine-red colour), نبيذي (burgundy), الجنسيه
 * (nationality), مثير / الاثاره alone (thriller books).
 */
import { normalizeArabicSearch } from "./souq-search.lib";

/** Adult: hides the product and counts toward the store rule. Matched anywhere in the text. */
export const SOUQ_ADULT_AR_SUBSTRINGS = [
  "للمتزوج",
  "كاندوم",
  "واقي ذكري",
  "انتصاب",
  "القذف",
  "القضيب",
  "المهبل",
  "فياجرا",
  "فياغرا",
  "سياليس",
  "ليفترا",
  "سبانش فلاي",
  "البرود الجنسي",
  "الصحه الجنسيه",
  "الرغبه الجنسيه",
  "زياده الرغبه",
  "الاوقات الزوجيه",
  "مستلزمات زوجيه",
  "لعبه زوجيه",
  "العاب زوجيه",
  "كوتشينه زوجيه",
  "كروت زوجيه",
  "قيود الحب",
  "قيود الاثاره",
  "كلبش",
  "كلابش",
  "خاتم هزاز",
  "نرد الاوضاع",
  "الاوضاع الزوجيه",
  "للاوضاع",
  "شراب الجسم",
  "حلمات",
  "لاثاره",
  "مداعبه",
] as const;

/** Adult Arabic whole words (no Arabic letter right before or after). */
export const SOUQ_ADULT_AR_WORDS = ["جنسي", "الجنسي"] as const;

/** Adult English whole words (no a-z letter right before or after). */
export const SOUQ_ADULT_EN_WORDS = [
  "sex",
  "sexy",
  "sexual",
  "condom",
  "condoms",
  "dildo",
  "dildos",
  "erotic",
  "viagra",
  "cialis",
  "levitra",
  "spanish fly",
  "bdsm",
  "fetish",
  "orgasm",
  "penis",
  "vagina",
  "libido",
  "erection",
  "ejaculation",
  "sex toy",
  "sex toys",
  "adult toy",
  "adult toys",
] as const;

/** Platform categories (`categories.slug`) whose products are adult. */
export const SOUQ_ADULT_CATEGORY_SLUGS = ["sexual-wellness"] as const;

/** Restricted (alcohol, pork, lingerie): hides that product only, never counts toward the store rule. */
export const SOUQ_RESTRICTED_AR_SUBSTRINGS = ["لانجري", "لانجيري", "لنجري", "خمور", "فودكا", "ويسكي", "خنزير"] as const;
export const SOUQ_RESTRICTED_AR_WORDS = ["نبيذ", "بيره"] as const;
export const SOUQ_RESTRICTED_EN_WORDS = ["lingerie", "vodka", "whisky", "whiskey", "pork"] as const;

/**
 * Store rule: a store with at least this many adult-flagged active products…
 */
export const SOUQ_ADULT_STORE_MIN_PRODUCTS = 5;
/** …that are at least this percent of its active products is hidden from Souq. */
export const SOUQ_ADULT_STORE_MIN_PERCENT = 20;

export type SouqContentFlag = "adult" | "restricted" | null;

const AR_LETTER = "ء-ي";
const SAFE_TERM = /^[ء-يa-z]+( [ء-يa-z]+)*$/;
const SAFE_SLUG = /^[a-z0-9-]+$/;

/** Throws unless every term is normalized and made of Arabic letters, a-z and single spaces. */
export function assertSafeTerms(terms: readonly string[], kind: "term" | "slug" = "term"): void {
  for (const term of terms) {
    const ok = kind === "slug" ? SAFE_SLUG.test(term) : SAFE_TERM.test(term) && normalizeArabicSearch(term) === term;
    if (!ok) throw new Error(`Unsafe Souq content-filter ${kind}: ${JSON.stringify(term)}`);
  }
}

const substringRegex = (terms: readonly string[]) => `(${terms.join("|")})`;
const wordRegex = (terms: readonly string[], letters: string) => `(^|[^${letters}])(${terms.join("|")})($|[^${letters}])`;

function regexesFor(group: { arSub: readonly string[]; arWords: readonly string[]; enWords: readonly string[] }): string[] {
  assertSafeTerms([...group.arSub, ...group.arWords, ...group.enWords]);
  return [substringRegex(group.arSub), wordRegex(group.arWords, AR_LETTER), wordRegex(group.enWords, "a-z")];
}

/**
 * POSIX regexes (valid in Postgres and JS) over the normalized title text; a
 * product matches a group when any of them matches.
 */
export const SOUQ_ADULT_REGEXES: readonly string[] = regexesFor({
  arSub: SOUQ_ADULT_AR_SUBSTRINGS,
  arWords: SOUQ_ADULT_AR_WORDS,
  enWords: SOUQ_ADULT_EN_WORDS,
});
export const SOUQ_RESTRICTED_REGEXES: readonly string[] = regexesFor({
  arSub: SOUQ_RESTRICTED_AR_SUBSTRINGS,
  arWords: SOUQ_RESTRICTED_AR_WORDS,
  enWords: SOUQ_RESTRICTED_EN_WORDS,
});
assertSafeTerms(SOUQ_ADULT_CATEGORY_SLUGS, "slug");

const isArLetter = (ch: string | undefined) => ch != null && ch >= "ء" && ch <= "ي";
const isEnLetter = (ch: string | undefined) => ch != null && ch >= "a" && ch <= "z";

function hasWord(text: string, word: string, isLetter: (ch: string | undefined) => boolean): boolean {
  for (let at = text.indexOf(word); at !== -1; at = text.indexOf(word, at + 1)) {
    if (!isLetter(text[at - 1]) && !isLetter(text[at + word.length])) return true;
  }
  return false;
}

function matches(text: string, group: { arSub: readonly string[]; arWords: readonly string[]; enWords: readonly string[] }): boolean {
  return (
    group.arSub.some((term) => text.includes(term)) ||
    group.arWords.some((word) => hasWord(text, word, isArLetter)) ||
    group.enWords.some((word) => hasWord(text, word, isEnLetter))
  );
}

/**
 * The filter's verdict for one product: its titles (every locale) and its
 * platform category slug. Adult wins over restricted.
 */
export function souqContentFlag(input: { titles: readonly (string | null | undefined)[]; categorySlug?: string | null }): SouqContentFlag {
  const text = normalizeArabicSearch(input.titles.filter((t): t is string => typeof t === "string").join(" "));
  if (input.categorySlug && (SOUQ_ADULT_CATEGORY_SLUGS as readonly string[]).includes(input.categorySlug)) return "adult";
  if (matches(text, { arSub: SOUQ_ADULT_AR_SUBSTRINGS, arWords: SOUQ_ADULT_AR_WORDS, enWords: SOUQ_ADULT_EN_WORDS })) return "adult";
  if (matches(text, { arSub: SOUQ_RESTRICTED_AR_SUBSTRINGS, arWords: SOUQ_RESTRICTED_AR_WORDS, enWords: SOUQ_RESTRICTED_EN_WORDS })) {
    return "restricted";
  }
  return null;
}

/** The store rule on counts of active, non-trashed products. */
export function souqAdultHeavyStore(counts: { adult: number; active: number }): boolean {
  return counts.adult >= SOUQ_ADULT_STORE_MIN_PRODUCTS && counts.adult * 100 >= SOUQ_ADULT_STORE_MIN_PERCENT * counts.active;
}
