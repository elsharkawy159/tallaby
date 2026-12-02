/** What the import steps share: the tree, its CSS, its scripts and the notes found on the way. */
import { addClass, type El } from "./dom";
import { wasClass, type CssStats, type Sheet } from "./css";
import type { ScriptInfo } from "./scripts";
import type { StyleReader } from "./styles";
import type { ImportNote, ImportNoteCode } from "./types";

export type Page = {
  /** Stands for `<body>`: its children are the page. */
  root: El;
  locale: "ar" | "en";
  sheet: Sheet;
  styles: StyleReader;
  scripts: ScriptInfo;
  stats: CssStats;
  renamed: Map<string, Set<string>>;
  openStates: Map<string, string>;
  /** Notes with the element they are about; given to its section once the page is split. */
  notes: { at: El | null; code: ImportNoteCode; count: number }[];
};

/** `at` must still be in the page when it is split: pass the parent of an element that goes. */
export function note(page: Page, code: ImportNoteCode, at: El | null, count = 1): void {
  if (count > 0) page.notes.push({ at, code, count });
}

/** Changes a tag, so that the page's rules for the old one still reach it. */
export function renameTag(page: Page, el: El, tag: string): void {
  if (el.tag === tag) return;
  addClass(el, wasClass(el.tag));
  const known = page.renamed.get(el.tag);
  if (known) known.add(tag);
  else page.renamed.set(el.tag, new Set([tag]));
  el.tag = tag;
}

/** Notes with the same code as one, their counts added. */
export function mergeNotes(notes: readonly { code: ImportNoteCode; count: number; params?: Record<string, string | number> }[]): ImportNote[] {
  const counts = new Map<ImportNoteCode, { count: number; params?: Record<string, string | number> }>();
  for (const { code, count, params } of notes) counts.set(code, { count: (counts.get(code)?.count ?? 0) + count, params: { ...counts.get(code)?.params, ...params } });
  return [...counts].map(([code, { count, params }]) => ({ code, params: { count, ...params } }));
}

// --- Words ----------------------------------------------------------------------

export const CART_WORDS = /add(?:ed)? to (?:my |your )?(?:cart|bag|basket)|\+ ?(?:cart|bag)|(?:أضف|اضف|أضيف|اضيف|إضافة|اضافة|ضيف|ضيفي|أضيفي|اضيفي)(?:ي|ها|ه)? ?(?:إلى|الى|الي|على|لـ)? ?(?:ال|لل)?(?:سلة|سله|عربة|عربه|عربية|حقيبة)/i;
export const BUY_WORDS =
  /^(?:buy|order|purchase|pre-?order|checkout|get yours|get it|get mine|claim|grab|i want|yes,? i want|start my order)\b|\b(?:buy|order|purchase) (?:now|it now|today|yours|here|one)\b|(?:^|\s)(?:اطلب|إطلب|أطلب|اطلبي|اطلبه|اطلبها|اطلبيه|اشتر|اشتري|إشتري|اشترِ|اشتريه|احصل|احصلي|شراء|إتمام الشراء|إتمام الطلب|أكمل الطلب|تأكيد الطلب|أكد الطلب|اكد الطلب|سجل طلبك|عايز|عايزة|أريد)(?:\s|$|ي\b|!)/i;
export const SHOP_WORDS =
  /\b(?:shop|browse|explore|discover|view|see)\b.{0,30}|\b(?:collections?|all products|store|catalog(?:ue)?)\b|تسوق|تسوّق|تصفح|تصفّح|اكتشف|استكشف|شاهد|شوف|عرض الكل|كل المنتجات|جميع المنتجات|المنتجات|المتجر|التشكيلة|المجموعة/i;
export const CART_PLACE = /(?:^|[\s_-])(?:cart|basket|shopping-?bag|bag)(?:$|[\s_-])|^(?:السلة|سلة|سلة التسوق|عربة التسوق|العربة)$/i;

/** One amount with its currency, in either order and either kind of digits. */
const CURRENCY = "(?:EGP|E£|£E|L\\.?E\\.?|SAR|AED|USD|KWD|QAR|\\$|€|£|جنيهات|جنيها|جنيهًا|جنيه|جنية|ج\\.? ?م\\.?|ريال|درهم|دينار|ر\\.? ?س\\.?|د\\.? ?إ\\.?)";
const AMOUNT = "[0-9٠-٩][0-9٠-٩,.٬٫]{0,12}";
export const PRICE = new RegExp(`(?:${CURRENCY}\\s{0,3}(${AMOUNT})|(${AMOUNT})\\s{0,3}${CURRENCY})(?:\\s{0,2}مصري)?`, "i");

/** The number of a price text, or null. */
export function priceNumber(text: string): number | null {
  const match = PRICE.exec(text);
  if (!match) return null;
  const digits = (match[1] ?? match[2]!)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/٫/g, ".")
    .replace(/[,٬](?=\d{3}(?:\D|$))/g, "");
  const value = Number.parseFloat(digits.replace(/,/g, "."));
  return Number.isFinite(value) ? value : null;
}
