import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";

/**
 * Tallaby Mate sorts a question in code before any AI (docs/plans/tallaby-mate.md
 * §4 step 3): a greeting or thanks gets a written reply, store-health words go
 * to the health check, anything else is a help question. Pure.
 */

export type MateMessageKind = "greeting" | "thanks" | "health" | "help";

/** Greetings and thanks are free only when that's all the message says. */
const SHORT_MESSAGE_WORDS = 5;

const norm = (value: string) => normalizeDocsSearch(value).replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

const GREETINGS = [
  "hi", "hello", "hey", "hiya", "yo", "good morning", "good evening", "good afternoon", "greetings",
  "مرحبا", "اهلا", "اهلا وسهلا", "هاي", "هلا", "السلام عليكم", "سلام عليكم", "سلام", "صباح الخير", "مساء الخير", "ازيك", "ازيكم",
].map(norm);

const THANKS = [
  "thanks", "thank you", "thx", "ty", "great thanks", "ok thanks", "perfect", "awesome", "got it",
  "شكرا", "شكرا جزيلا", "متشكر", "متشكرين", "تسلم", "تسلمي", "الف شكر", "مشكور", "جزاك الله خيرا", "تمام شكرا", "تمام", "ممتاز",
].map(norm);

/** Filler that may sit next to a greeting or thanks ("hi Mate", "thanks a lot"). */
const FILLER = new Set(
  ["mate", "tallaby", "a", "lot", "so", "much", "very", "there", "again", "يا", "جدا", "كتير", "طلبي", "ليك", "لك", "و"].map(norm),
);

/** Phrases that ask about the seller's own store's health. Matched as substrings of the normalized message. */
const HEALTH_PHRASES = [
  // English
  "store health", "shop health", "health check", "health of my store", "my store ok", "is my store ready",
  "is my store working", "is my store fine", "check my store", "review my store", "what is wrong with my store", "what's wrong with my store",
  "whats wrong with my store", "why no orders", "why don't i get orders", "why dont i get orders", "why am i not getting orders",
  "no orders yet", "not getting orders", "why no sales", "no sales yet", "why is my store offline", "my store offline",
  "what should i fix", "what to fix first", "how is my store doing",
  // Arabic
  "صحه المتجر", "حاله المتجر", "صحه متجري", "حاله متجري", "فحص المتجر", "افحص متجري", "راجع متجري", "مراجعه المتجر",
  "متجري سليم", "متجري جاهز", "متجري تمام", "ايه مشكله متجري", "ما مشكله متجري", "مشكله في متجري",
  "ليه مفيش طلبات", "ليه مافيش طلبات", "لماذا لا توجد طلبات", "لماذا لا تصلني طلبات", "لا تصلني طلبات", "مش بيجيلي طلبات",
  "مفيش طلبات", "ليه مش بيجيلي طلبات", "لماذا متجري مغلق", "ليه متجري مقفول", "متجري مقفول", "متجري مغلق", "ماذا اصلح",
  "اصلح ايه", "ايه اللي ناقص", "ما الذي ينقص",
].map(norm);

function onlyFrom(words: string[], phrases: readonly string[]): boolean {
  const rest = words.filter((word) => !FILLER.has(word)).join(" ");
  if (!rest) return false;
  // Every remaining run of words must be one of the phrases ("hi hello" is still a greeting).
  let left = ` ${rest} `;
  for (const phrase of [...phrases].sort((a, b) => b.length - a.length)) {
    while (left.includes(` ${phrase} `)) left = left.replace(` ${phrase} `, " ");
  }
  return left.trim() === "";
}

export function classifyMateMessage(message: string): MateMessageKind {
  const text = norm(message);
  const words = text ? text.split(" ") : [];
  if (words.length && words.length <= SHORT_MESSAGE_WORDS) {
    if (onlyFrom(words, GREETINGS)) return "greeting";
    if (onlyFrom(words, THANKS) || onlyFrom(words, [...THANKS, ...GREETINGS])) return "thanks";
  }
  const padded = ` ${text} `;
  // A phrase starts at a word; its last word may go on ("صحه متجري" in "صحه متجرى؟", "my store ok" in "my store okay").
  if (HEALTH_PHRASES.some((phrase) => padded.includes(` ${phrase}`))) return "health";
  return "help";
}

/**
 * Words that tie a question to Tallaby or to selling online. A help question
 * with no docs match and none of these is off topic (free refusal, §4 step 3).
 * Prefixes, matched at the start of a word of the normalized question.
 */
const TOPIC_WORDS = [
  // English
  "tallaby", "store", "shop", "sell", "seller", "product", "order", "customer", "coupon", "discount", "promo", "ship", "deliver",
  "courier", "bosta", "domain", "website", "site", "theme", "template", "page", "pay", "card", "wallet", "balance", "top", "credit",
  "point", "plan", "pro", "fee", "price", "stock", "inventory", "categor", "brand", "variant", "photo", "image", "pixel", "facebook",
  "meta", "tiktok", "google", "seo", "email", "whatsapp", "app", "dashboard", "account", "setting", "checkout", "cart", "invoice",
  "return", "refund", "review", "blog", "menu", "logo", "banner", "api", "webhook", "excel", "import", "export", "souq", "instapay",
  "cash", "cod", "ai", "subscriber", "campaign", "notification", "rider", "zone", "language", "arabic", "english", "translate",
  // Arabic (normalized)
  "طلبي", "متجر", "محل", "بيع", "ابيع", "منتج", "طلب", "اوردر", "عميل", "زبون", "عملاء", "كوبون", "خصم", "كود", "شحن", "توصيل",
  "مندوب", "بوسطه", "نطاق", "دومين", "موقع", "ثيم", "قالب", "تصميم", "صفحه", "دفع", "بطاقه", "فيزا", "محفظه", "رصيد", "نقاط", "نقطه",
  "خطه", "باقه", "اشتراك", "رسوم", "عموله", "سعر", "اسعار", "مخزون", "كميه", "تصنيف", "قسم", "اقسام", "ماركه", "علامه", "مقاس", "لون",
  "صور", "صوره", "بيكسل", "بكسل", "فيسبوك", "تيك", "جوجل", "بريد", "واتساب", "واتس", "تطبيق", "اعدادات", "حساب", "سله", "فاتوره",
  "مرتجع", "استرجاع", "تقييم", "مدونه", "قائمه", "شعار", "بانر", "اكسل", "استيراد", "تصدير", "سوق", "انستاباي", "كاش", "ذكاء",
  "مشترك", "حمله", "اشعار", "لغه", "عربي", "انجليزي", "ترجمه", "لوحه",
].map(norm);

const ARABIC = /\p{Script=Arabic}/u;

/**
 * True when a word of the question starts with one of `words` (normalized):
 * Arabic words also without ال or a و/ف/ب/ل in front; Latin words under 4
 * letters only whole ("ai" is not "air"). A phrase of several words matches
 * where it starts at a word.
 */
export function hasMateWord(question: string, words: readonly string[]): boolean {
  const text = norm(question);
  const tokens = text.split(" ").filter(Boolean);
  const forms = tokens.flatMap((token) => [token, token.replace(/^(?:[وفبلك]?ال|[وفبل])(?=\p{L}{3})/u, "")]);
  const padded = ` ${text} `;
  return words.some((word) =>
    word.includes(" ")
      ? padded.includes(` ${word}`)
      : forms.some((form) => form === word || ((word.length >= 4 || ARABIC.test(word)) && form.startsWith(word))),
  );
}

/** True when the docs search found nothing AND the question has no Tallaby or selling word. */
export function isOffTopic(question: string, docsHits: number): boolean {
  if (docsHits > 0) return false;
  return !hasMateWord(question, TOPIC_WORDS);
}
