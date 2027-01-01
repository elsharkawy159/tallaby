import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";
import type { ProductFact } from "../connectors/store-connector.types";
import { wordsOf } from "../facts/words.lib";
import { rootsOf } from "../knowledge/match-knowledge.lib";

/**
 * An outside website often doesn't say which size or colour is left. The model
 * then calls each of them available, so code has the last word.
 */

const SAYS_AVAILABLE = /(?<!\p{L})(?:و?(?:ال)?(?:متاح|متوفر|موجود)(?:ه|ين)?|ايوه|نعم|available|in stock|yes)(?!\p{L})/u;
const SAYS_NOT = /(?<!\p{L})(?:مش|غير|مفيش|معنديش|للاسف|خلص|not|no|isn't|aren't|don't|sold out|unavailable)(?!\p{L})/u;
const SAYS_WHERE = /صفح(?:ه|ات) (?:كل )?(?:ال)?منتج|product'?s? page/;
/** "The price is on the card" says nothing about stock. */
const ABOUT_CARD = /[^.؟!]*(?:كارت|كروت|بطاقه|card)[^.؟!]*/g;
/** "Which sizes?" wants the list, not one of them. */
const ASKS_WHICH = /(?<!\p{L})(?:ايه|انهي|what|which)(?!\p{L})/u;
const SIZES: Record<string, string> = { سمول: "s", ميديم: "m", لارج: "l", small: "s", medium: "m", large: "l" };

const PAGE = {
  Arabic: { one: (title: string, option: string) => `${option} من اختيارات ${title}. صفحة المنتج بتوضح لو الاختيار ده لسه موجود دلوقتي.`, many: "صفحة المنتج بتوضح الموجود دلوقتي من كل اختيار." },
  English: { one: (title: string, option: string) => `${title} comes in ${option}. The product's page shows if that option is in stock now.`, many: "The product's page shows which options are in stock now." },
};

/** Words of the question that are one of the product's options, as the store writes them: "42", "أسود". */
function askedOptions(question: string, product: ProductFact): string[] {
  const plain = (word: string) => [...rootsOf(word)][0] ?? wordsOf(word)[0] ?? "";
  const inTitle = new Set(wordsOf(product.title).map(plain));
  const written = new Map(product.options.flatMap(({ name }) => (name.split(" / ").at(-1) ?? "").split(/\s+/)).map((word) => [plain(word), word]));
  const asked = wordsOf(question).map((word) => SIZES[word] ?? plain(word));
  return [...new Set(asked)].flatMap((word) => (word && written.has(word) && !inTitle.has(word) ? [written.get(word)!] : []));
}

export function withoutStockClaims(text: string, question: string, products: readonly ProductFact[], language: "Arabic" | "English"): string {
  const unsure = products.filter((product) => product.available !== false && product.options.some(({ available }) => available === null));
  const said = normalizeDocsSearch(text);
  if (!unsure.length || !SAYS_AVAILABLE.test(said.replace(ABOUT_CARD, "")) || SAYS_NOT.test(said)) return text;
  const words = PAGE[language];
  const [product] = unsure;
  const asked = products.length > 1 || ASKS_WHICH.test(normalizeDocsSearch(question)) ? [] : askedOptions(question, product!);
  if (asked.length) return words.one(product!.title, asked.join(language === "Arabic" ? "، " : ", "));
  return SAYS_WHERE.test(said) ? text : `${text} ${words.many}`;
}
