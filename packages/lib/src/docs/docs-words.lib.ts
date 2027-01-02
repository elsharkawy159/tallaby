/**
 * The words of a docs search or question: one spelling for letters typed in
 * different ways, synonyms, and the words that say nothing. Shared by the search
 * of docs.tallaby.com (docs-search.lib.ts) and Tallaby Mate
 * (docs-knowledge.server.ts). Pure, with no Node imports: it ships to the browser.
 */

/**
 * One spelling for what people type in different ways: أ إ آ ٱ → ا, ة → ه,
 * ى → ي, no harakat or tatweel, Arabic digits as 0-9, lowercase.
 */
export function normalizeDocsSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ؐ-ًؚ-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/\s+/g, " ")
    .trim();
}

/** The words of a search. "المنتجات" also finds "منتجات": a longer word drops its article. */
export function docsSearchTerms(query: string): string[] {
  return normalizeDocsSearch(query)
    .split(" ")
    .filter(Boolean)
    .map((term) => (term.length > 4 && term.startsWith("ال") ? term.slice(2) : term));
}

/**
 * Words people use for the same thing. A group counts as one word of the
 * question, scored by its best spelling on the page; the spelling the seller
 * typed counts fully, the others a little less. Longer spellings are matched
 * first, so "شحن الرصيد" (top up) is the wallet and not shipping. Verbs
 * ("add", "connect") only break ties between topics, so they weigh less.
 */
const SYNONYM_GROUPS: readonly { spellings: readonly string[]; weight?: number }[] = [
  { spellings: ["كوبون", "كود خصم", "كود الخصم", "خصم", "coupon", "discount code", "promo code", "promo", "discount"] },
  { spellings: ["دومين", "نطاق", "domain"] },
  { spellings: ["شحن", "توصيل", "مناطق التوصيل", "delivery", "shipping", "ship", "zone"] },
  // "my delivery guys" are riders: two words, so they win over shipping's "delivery".
  { spellings: ["مندوب", "مناديب", "rider", "courier", "driver", "delivery guy", "delivery boy", "delivery man"] },
  { spellings: ["منتج", "product"] },
  { spellings: ["طلب", "اوردر", "order"] },
  { spellings: ["ثيم", "قالب", "تصميم", "theme", "template"] },
  { spellings: ["محفظه", "رصيد", "شحن الرصيد", "شحن رصيد", "wallet", "balance", "top up"] },
  { spellings: ["دفع", "payment", "pay", "paid"] },
  { spellings: ["بطاقه", "فيزا", "كارت", "card", "visa"] },
  { spellings: ["بيكسل", "بكسل", "pixel", "تتبع", "tracking"] },
  { spellings: ["فيسبوك", "ميتا", "facebook", "meta"] },
  // The docs say «الفئات»; sellers say «تصنيفات».
  { spellings: ["فئه", "فئات", "تصنيف", "category", "categories", "collection"] },
  { spellings: ["مرتجع", "استرجاع", "يرجع", "ترجيع", "الغاء", "return", "refund", "cancel"] },
  { spellings: ["محذوف", "حذف", "مسح", "اتمسح", "delete", "trash", "removed"] },
  { spellings: ["نشر", "انشر", "publish"] },
  { spellings: ["رقمي", "digital", "ebook", "e-book", "pdf", "download"] },
  { spellings: ["رسوم", "عموله", "fee", "commission"] },
  // «بكام» is how Egyptians ask for a price.
  { spellings: ["سعر", "اسعار", "بكام", "تكلفه", "price", "pricing", "cost"] },
  { spellings: ["باقه", "باقات", "باقت", "اشتراك", "plan", "subscription"] },
  { spellings: ["شعار", "لوجو", "logo"] },
  { spellings: ["فريق", "موظف", "staff", "team member", "employee"] },
  { spellings: ["فاتوره", "فواتير", "invoice", "bill"] },
  { spellings: ["لم تكتمل", "سله متروكه", "سلات متروكه", "abandoned cart", "not completed"] },
  { spellings: ["سحب", "اسحب", "withdraw", "payout"] },
  { spellings: ["فلوس", "اموال", "money"], weight: 0.5 },
  { spellings: ["تسويق بالعموله", "افلييت", "افيليت", "affiliate", "referral"] },
  { spellings: ["مخزون", "مخزن", "inventory", "stock"] },
  { spellings: ["واتس", "whatsapp"] },
  { spellings: ["تيك توك", "تيكتوك", "tiktok"] },
  { spellings: ["انستاباي", "انستا باي", "instapay"] },
  { spellings: ["فودافون", "vodafone"] },
  { spellings: ["جوجل شيت", "شيت", "google sheet", "sheet"] },
  { spellings: ["جوجل", "google"] },
  { spellings: ["شات جي بي تي", "تشات جي بي تي", "chatgpt", "chat gpt"] },
  { spellings: ["محركات البحث", "سيو", "seo"] },
  { spellings: ["ضريبه", "ضريبي", "ضرائب", "tax"] },
  { spellings: ["صلاحيات", "صلاحيه", "permission"] },
  // "add the order myself": the docs say "yourself" / «بنفسك».
  { spellings: ["بنفسي", "بنفسك", "يدوي", "myself", "yourself", "manually"] },
  { spellings: ["لون", "الوان", "color", "colour"] },
  // Every page is about the store: the word only breaks ties, like the verbs.
  { spellings: ["متجر", "store", "shop"], weight: 0.5 },
  // Its own group, so it isn't read as "shop".
  { spellings: ["شوبيفاي", "شوبي فاي", "shopify"] },
  { spellings: ["اضافه", "اضيف", "اضف", "ضيف", "add"], weight: 0.5 },
  { spellings: ["ربط", "اربط", "connect", "link"], weight: 0.5 },
  { spellings: ["تعديل", "اعدل", "عدل", "اغير", "edit", "change", "modify"], weight: 0.5 },
  { spellings: ["اكتب", "write"], weight: 0.5 },
];

/** Words that say nothing about the topic: question words, pronouns, the brand. */
const STOP_WORDS = new Set(
  [
    // English
    "how", "do", "does", "did", "i", "me", "my", "mine", "we", "our", "you", "your", "the", "a", "an", "to", "of", "in", "on", "at",
    "for", "from", "with", "and", "or", "is", "are", "was", "be", "can", "could", "should", "would", "will", "where", "what", "when",
    "why", "which", "who", "it", "its", "this", "that", "there", "here", "please", "want", "need", "help", "tallaby", "find", "see",
    "get", "i'm", "im", "dashboard", "set", "up", "one", "make", "use", "using", "new", "not", "cant", "can't",
    "whats", "what's", "hows", "how's", "it's", "much", "many", "per", "r", "u", "pls", "plz", "something",
    // Arabic (normalized: ا for أإآ, ه for ة, ي for ى)
    "كيف", "ازاي", "فين", "اين", "وين", "هل", "ما", "ماذا", "ايه", "اي", "في", "من", "الي", "علي", "عن", "مع", "انا", "اني", "عايز",
    "عاوز", "اريد", "ابغي", "محتاج", "ممكن", "يمكن", "لو", "هو", "هي", "ده", "دي", "دا", "هذا", "هذه", "ثم", "او", "و", "يا", "طلبي",
    "لوحه", "التحكم", "بتاعي", "بتاعتي", "بتاع", "جديد", "جديده", "اعمل", "كام", "مش", "ليه", "بس", "كده",
  ].flatMap(docsSearchTerms),
);

/** One word of the question, or one synonym group: `typed` are the spellings found in the question. */
export type DocsQuestionConcept = { terms: readonly string[]; typed: readonly string[]; weight: number };

type Synonym = { group: number; spelling: string; words: string[] };

/**
 * «للمنتجات», «والالوان», «بالسحب» → «المنتجات», «الالوان», «السحب»: a joined
 * «لل» or و/ف/ب/ك before «ال» becomes «ال», which docsSearchTerms then drops.
 */
const stripArabicPrefix = (word: string) => normalizeDocsSearch(word).replace(/^(?:لل|[وفبك]ال)(?=\p{L}{3})/u, "ال");

/**
 * A light stem for a word outside the synonym groups. Page words are matched
 * as substrings, so a shorter stem only widens the match. English: "policy" →
 * "polic" (finds "policies"), "orders" → "order". Arabic: «سياسه» → «سياس»
 * (finds «سياسات»), «تصنيفات» → «تصنيف».
 */
function stem(token: string): string {
  if (/\p{Script=Arabic}/u.test(token)) {
    if (token.length >= 5 && token.endsWith("ات")) return token.slice(0, -2);
    if (token.length >= 4 && token.endsWith("ه")) return token.slice(0, -1);
    return token;
  }
  if (!/^[a-z]+$/.test(token)) return token;
  if (token.length > 5 && (token.endsWith("ies") || token.endsWith("ing"))) return token.slice(0, -3);
  if (token.length > 4 && token.endsWith("ed")) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) return token.slice(0, -1);
  if (token.length > 4 && token.endsWith("y")) return token.slice(0, -1);
  return token;
}

/** The words of a question, without punctuation or joined Arabic prefixes. A field name ("product.price") stays one word. */
function docsQuestionTokens(question: string): string[] {
  const raw = question.replace(/(?<![a-z])[._]|[._](?![a-z])|[^\p{L}\p{M}\p{N}\s._'-]/giu, " ").split(/\s+/).map(stripArabicPrefix);
  return docsSearchTerms(raw.join(" "));
}

/** Every spelling, longest first (by words, then letters); `words` as docsQuestionTokens writes the question. */
const SYNONYMS: readonly Synonym[] = SYNONYM_GROUPS.flatMap(({ spellings }, group) =>
  spellings.map((raw) => ({ group, spelling: normalizeDocsSearch(raw), words: docsQuestionTokens(raw) })),
).sort((a, b) => b.words.length - a.words.length || b.spelling.length - a.spelling.length);

/**
 * A search as one phrase, to compare with a page's `keywords`: «طلبي بكام؟» and
 * «بكام» are the same. Only words that say nothing ("what is Tallaby") stay as typed.
 */
export function docsSearchPhrase(query: string): string {
  const tokens = docsQuestionTokens(query);
  const topic = tokens.filter((token) => !STOP_WORDS.has(token));
  return (topic.length ? topic : tokens).join(" ");
}

/** The question's topic words, stop words out, synonyms grouped. */
export function docsQuestionConcepts(question: string): DocsQuestionConcept[] {
  const tokens = docsQuestionTokens(question).filter((token) => !STOP_WORDS.has(token));
  const used = new Array<boolean>(tokens.length).fill(false);
  const typed = new Map<number, string[]>();

  for (const synonym of SYNONYMS) {
    for (let start = 0; start + synonym.words.length <= tokens.length; start++) {
      const fits = synonym.words.every((word, offset) => !used[start + offset] && tokens[start + offset]!.startsWith(word));
      if (!fits) continue;
      synonym.words.forEach((_, offset) => (used[start + offset] = true));
      typed.set(synonym.group, [...(typed.get(synonym.group) ?? []), synonym.spelling]);
    }
  }

  const groups = [...typed].map(([group, spellings]): DocsQuestionConcept => {
    const { spellings: all, weight = 1 } = SYNONYM_GROUPS[group]!;
    return { terms: [...new Set(all.map(normalizeDocsSearch))], typed: [...new Set(spellings)], weight };
  });
  const words = tokens
    .filter((token, index) => !used[index] && token.length > 1)
    .map(stem)
    .map((token): DocsQuestionConcept => ({ terms: [token], typed: [token], weight: 1 }));
  return [...groups, ...words];
}
