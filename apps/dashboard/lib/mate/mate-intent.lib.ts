import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";

/**
 * Tallaby Mate sorts a question in code before any AI (docs/plans/tallaby-mate.md
 * §4 step 3): a greeting or thanks gets a written reply, a request to reach
 * our team gets a written reply with the WhatsApp button, store-health words go
 * to the health check, anything else is a help question. Pure.
 */

export type MateMessageKind = "greeting" | "thanks" | "contact" | "health" | "help";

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

/**
 * Asking to reach Tallaby's team (support, a person, our WhatsApp). Matched
 * where a phrase starts at a word of the normalized message, like
 * `hasMateWord`. Free reply with the WhatsApp button, no AI.
 */
const CONTACT_PHRASES = [
  // English
  "customer service", "customer support", "customer care", "support team", "tech support", "technical support", "talk to support",
  "contact support", "speak to support", "reach support", "support number", "support whatsapp", "whatsapp support", "whatsapp number",
  "your whatsapp", "your number", "your phone", "talk to someone", "talk to somebody", "talk to a person", "talk to a human",
  "talk to human", "talk to your team", "talk to the team", "talk to you", "talk to an agent", "talk to agent", "speak to someone",
  "speak to a person", "speak to a human", "speak with someone", "speak with a person", "real person", "a human", "human agent",
  "live agent", "live chat", "an agent", "contact you", "contact us", "contact tallaby", "contact the team", "contact your team",
  "reach you", "reach your team", "call you", "human",
  // Arabic (normalized: no hamza, ة → ه)
  "خدمه العملاء", "خدمه عملاء", "الدعم", "الدعم الفني", "فريق الدعم", "رقم الدعم", "رقم واتساب", "رقم الواتساب", "رقم الواتس",
  "رقمكم", "رقم تليفونكم", "رقم هاتفكم", "واتسابكم", "اكلم حد", "اكلم خدمه", "اكلم الدعم", "اكلم فريق", "اكلم موظف", "اكلمكم",
  "اتكلم مع حد", "اتكلم مع خدمه", "اتكلم مع الدعم", "اتكلم معاكم", "اتكلم مع موظف", "اتكلم مع انسان", "التحدث مع فريق",
  "التحدث مع الدعم", "التحدث مع موظف", "التحدث مع شخص", "اتحدث مع فريق", "اتحدث مع الدعم", "اتحدث مع موظف", "اتحدث مع شخص",
  "اتواصل معكم", "تواصل معكم", "التواصل معكم", "اتواصل معاكم", "تواصل معاكم", "اتصل بكم", "الاتصال بكم", "شخص حقيقي",
  "انسان", "كلموني",
].map(norm);

/** WhatsApp alone ("whatsapp?", «رقم الواتساب») is a contact request only in a short message. */
const WHATSAPP_WORDS = ["whatsapp", "whats app", "واتساب", "واتس اب", "واتس", "الواتساب", "الواتس"].map(norm);
const CONTACT_SHORT_WORDS = 4;

/**
 * Words that make WhatsApp or "contact" a store feature, not a request to
 * reach us: "connect the WhatsApp button", «ازاي اربط واتساب بالمتجر».
 */
const FEATURE_WORDS = [
  // English
  "button", "connect", "link", "add", "set up", "setup", "enable", "turn on", "install", "integrat", "change", "edit", "widget",
  "icon", "notification", "my customers", "to my store", "on my store", "in my store", "for my store", "to my site", "on my site",
  "my website", "to the store", "on the store", "in the store", "the checkout", "api", "page", "form",
  // Arabic
  "زر", "زرار", "ازرار", "اربط", "ربط", "اضيف", "اضافه", "اضف", "افعل", "تفعيل", "اغير", "تغيير", "عدل", "تعديل", "صفحه",
  "ايقونه", "رسائل", "اشعار", "اشعارات", "عملائي", "للعملاء", "لعملائي", "في المتجر", "للمتجر", "بالمتجر", "في متجري", "لمتجري",
  "علي المتجر", "في الموقع", "علي الموقع", "للموقع", "بالموقع", "في موقعي", "لموقعي",
].map(norm);

/** True when the seller asks to reach Tallaby's team, not about a store feature. */
export function isContactRequest(message: string): boolean {
  if (hasMateWord(message, FEATURE_WORDS)) return false;
  if (hasMateWord(message, CONTACT_PHRASES)) return true;
  const words = norm(message).split(" ").filter((word) => word && !FILLER.has(word));
  return words.length > 0 && words.length <= CONTACT_SHORT_WORDS && hasMateWord(message, WHATSAPP_WORDS);
}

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
  if (isContactRequest(message)) return "contact";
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
