import { normalizeDocsSearch } from "@workspace/lib/docs/docs-search";
import type { ChatAnswer, ChatInput, ChatOutput } from "../dto/chat.dto";
import type { ChatFacts } from "../facts/find-facts";
import { answerLanguage, deliveryText, knowledgeText, storeText } from "../prompt/chat-prompt.lib";
import { withoutStockClaims } from "./option-stock.lib";

/**
 * The last word on an answer: code, not the model. Money, percentages and
 * times must be in the store's own facts, product codes must be ones we sent,
 * and links are removed. A wrong number refuses the answer, or its sentence
 * when the products beside it are enough.
 */

const NUMBER = "\\d+(?:\\.\\d+)?";
/** Whole words only: the end of "زجاج 1.5" isn't "ج 1.5", and "5 left" isn't "5 LE". */
const CURRENCY = "(?<!\\p{L})(?:جنيه|جنيها|جنيهات|ج\\.?م|ج|egp|l\\.?e|pounds?|ريال|sar|درهم|aed|دينار|kwd|usd|dollars?|\\$)(?!\\p{L})";
const NUMBER_WORD = "(?:الاف|ميه|مايه|مائه|ميتين|متين|تلتميه|ربعميه|خمسميه|ستميه|سبعميه|تمنميه|تسعميه|الف|الفين|عشره|عشرين|تلاتين|اربعين|خمسين|ستين|سبعين|تمانين|تسعين|hundred|thousand|fifty|twenty|thirty|forty|sixty|seventy|eighty|ninety|ten)";
const TIME = "(?:يوم|ايام|ساعه|ساعات|اسبوع|اسابيع|شهر|شهور|اشهر|سنه|سنين|سنوات|days?|hours?|weeks?|months?|years?|business days?|working days?)";

const MONEY = new RegExp(`(${NUMBER})\\s*${CURRENCY}|${CURRENCY}\\s*(${NUMBER})`, "gu");
const PERCENT = new RegExp(`(${NUMBER})\\s*(?:[%٪]|في الميه|بالميه|percent)|[%٪]\\s*(${NUMBER})`, "g");
const MONEY_WORDS = new RegExp(`${NUMBER_WORD}\\s+${CURRENCY}`, "u");
const TIMES = new RegExp(`(${NUMBER})(?:\\s*(?:-|الي|ل|to)\\s*(${NUMBER}))?\\s*${TIME}`, "g");
/** Times said without a number, and the words or numbers in the facts that make them true. */
const TIME_WORDS: [RegExp, RegExp][] = [
  [/(?:^|\s)يومين|two days/, /يومين|(?<!\d)2(?!\d)|two days/],
  [/(?:^|\s)(?:ب|ل|ال)?اسبوعين|two weeks/, /اسبوعين|(?<!\d)14(?!\d)|two weeks/],
  [/(?<!\d )(?<!\d)(?:^|\s)(?:ب|ل|ال)?اسبوع(?!ين)|(?:a|one) week/, /اسبوع(?!ين)|(?<!\d)7(?!\d)|week/],
  [/(?:^|\s)(?:ل|ال)?شهرين|two months/, /شهرين|(?<!\d)2 (?:شهر|month)|two months/],
  [/(?<!\d )(?:^|\s)(?:ل|ال)?سنه(?:\s|$)|(?:a|one)[- ]year/, /سنه|(?<!\d)12 (?:شهر|month)|year/],
];
const WORKING_DAYS = /(?:يوم|ايام) (?:عمل|شغل)|(?:working|business) days?/;
const LINK = /(?:https?:\/\/|www\.)\S+/gi;

/** One spelling, Latin digits, "1,200" as "1200". */
function plain(text: string): string {
  return normalizeDocsSearch(text)
    .replace(/٫/g, ".")
    .replace(/(\d)[,٬](?=\d{3}(?!\d))/g, "$1");
}

const numbersIn = (text: string) => (plain(text).match(new RegExp(NUMBER, "g")) ?? []).map(Number);

function matches(pattern: RegExp, text: string): number[] {
  return [...text.matchAll(pattern)].flatMap((match) => match.slice(1).filter((group) => group !== undefined).map(Number));
}

/** What the store says about itself: its policies, delivery and the seller's own answers. */
const storeWords = (facts: ChatFacts) => plain(`${storeText(facts)}\n${deliveryText(facts)}\n${knowledgeText(facts)}`);

/** Why the text can't be shown, or null. */
export function wrongNumber(text: string, facts: ChatFacts, input: Pick<ChatInput, "text" | "history">): "money" | "percent" | "time" | "number" | null {
  const answer = plain(text);
  const storeFacts = storeWords(facts);
  const productFacts = plain(facts.products.map(({ fact }) => [fact.title, fact.summary, ...fact.options.map((option) => option.name)].join("\n")).join("\n"));

  // Each kind has its own proof: a delivery fee of 50 doesn't make "50% off" true.
  const money = new Set(matches(MONEY, storeFacts));
  // "Nothing under 500" repeats the shopper's own budget.
  if (facts.budget !== null) money.add(facts.budget);
  const percents = new Set(matches(PERCENT, storeFacts));
  // "100% cotton" is the product's; a discount would be on the card.
  for (const value of matches(PERCENT, productFacts)) percents.add(value);
  if (matches(MONEY, answer).some((value) => !money.has(value)) || MONEY_WORDS.test(answer)) return "money";
  if (matches(PERCENT, answer).some((value) => !percents.has(value))) return "percent";

  const known = `${storeFacts}\n${productFacts}`;
  const times = new Set(matches(TIMES, known));
  if (matches(TIMES, answer).some((value) => !times.has(value))) return "time";
  if (WORKING_DAYS.test(answer) && !WORKING_DAYS.test(storeFacts)) return "time";
  if (TIME_WORDS.some(([said, proof]) => said.test(answer) && !proof.test(known))) return "time";

  const shopperWords = [input.text, ...input.history.filter((message) => message.role === "user").map((message) => message.text)].join("\n");
  const allowed = new Set([...numbersIn(known), ...money, ...numbersIn(shopperWords)]);
  // "Three models": how many products it can see.
  for (let count = 1; count <= facts.products.length; count++) allowed.add(count);
  return numbersIn(answer).some((value) => !allowed.has(value)) ? "number" : null;
}

/** Models turn "3 days" into "3 working days". The extra word goes, unless the store says it of that same number. */
function plainDays(text: string, facts: ChatFacts): string {
  const known = storeWords(facts);
  const said = (count: string) => new RegExp(`(?<!\\d)${plain(count)} (?:(?:يوم|ايام) (?:عمل|شغل)|(?:working|business) days?)`).test(known);
  return text
    .replace(/([\d٠-٩]+)(\s*(?:أيام|ايام|يوم))\s+(?:عمل|شغل)/g, (whole, count: string, days: string) => (said(count) ? whole : count + days))
    .replace(/(\d+)\s+(?:working|business)\s+(days?)/gi, (whole, count: string, days: string) => (said(count) ? whole : `${count} ${days}`));
}

/** "14 days from receipt", when the store only wrote "14 days". */
const PERIOD = "(?:[\\d٠-٩]+\\s*(?:يوم[ًا]*|[أا]يام|[أا]سبوع|[أا]سابيع|شهر|شهور|ساع[ةه])|[أا]سبوع(?:ين)?|يومين|شهر(?:ين)?)";
const STARTS_AR = new RegExp(`(${PERIOD})\\s+(?:من|بعد)\\s+(?:(?:تاريخ|يوم|وقت)\\s+)?(?:ال)?([إا]ستلام|توصيل|وصول|شراء)(?:ك|ه|ها)?(?:\\s+(?:لل|ال)(?:منتج|طلب|[أا]وردر|شحنة))?(?!\\p{L})`, "gu");
const STARTS_EN = /(\d+\s*(?:days?|weeks?|months?|hours?))\s+(?:of|from|after)\s+(?:the\s+)?(?:(?:date|day)\s+of\s+)?(receipt|receiving|delivery|arrival|purchase|buying)(?:\s+(?:of\s+)?(?:the|your|it)\b(?:\s+(?:item|order|product|purchase))?)?/gi;
const WHEN = "(?:من|بعد) (?:(?:تاريخ|يوم|وقت) )?(?:ما )?(?:ال)?";
const WHEN_EN = "(?:of|from|after) (?:the )?(?:(?:date|day) of )?";
const FROM_RECEIPT = new RegExp(`${WHEN}(?:استلام|توصيل|وصول|تستلم|يوصل)|${WHEN_EN}(?:receipt|receiving|delivery|arrival)`);
const FROM_PURCHASE = new RegExp(`${WHEN}(?:شراء|تشتري)|${WHEN_EN}(?:purchase|buying)`);

function withoutStartDates(text: string, facts: ChatFacts): string {
  const known = storeWords(facts);
  const keepOrDrop = (whole: string, period: string, start: string) => ((/شراء|purchase|buying/i.test(start) ? FROM_PURCHASE : FROM_RECEIPT).test(known) ? whole : period);
  return text.replace(STARTS_AR, keepOrDrop).replace(STARTS_EN, keepOrDrop);
}

const OUR_WORDS = {
  Arabic: {
    bestSellers: "معنديش معلومة عن الأكثر مبيعًا", someProducts: "، لكن دي منتجات من المتجر",
    overBudget: "ملقيتش حاجة في الميزانية دي. ", closest: "دي أقرب المنتجات لسؤالك، ", onCard: "والسعر على كارت كل منتج.", onPage: "والسعر في صفحة كل منتج.",
  },
  English: {
    bestSellers: "I don't know which products sell the most", someProducts: ", but here are some from the store",
    overBudget: "I found nothing in that budget. ", closest: "These are the closest products to your question. ", onCard: "Each card shows the price.", onPage: "Each product's page shows the price.",
  },
};

/** "ممكن تشوفي", said to someone who never said they are a woman. */
const TO_A_WOMAN = /(?<!\p{L})(و?(?:تقدر|تشوف|تحب|تجرب|تختار|تتواصل|تطلب|تسأل|تسال|تتابع|تعرف|تبدل|تستبدل|ترجع|تدفع|تضيف|تكتب|تبعت|تستخدم))ي(?=(?:ها|ه|هم|نا)?(?!\p{L}))/gu;
const SHE_SAID = /(?<!\p{L})(?:عايزه|عاوزه|محتاجه|حابه|انا ام|لابسه|بدوره|خايفه|مش عارفه)(?!\p{L})/u;

/** The everyday neutral form, unless the shopper wrote about herself. */
function neutralWords(text: string, input: Pick<ChatInput, "text" | "history">): string {
  const shopper = plain([input.text, ...input.history.filter((message) => message.role === "user").map((message) => message.text)].join(" "));
  return SHE_SAID.test(shopper) ? text : text.replace(TO_A_WOMAN, "$1");
}

export function checkAnswer(
  output: ChatOutput,
  facts: ChatFacts,
  input: Pick<ChatInput, "text" | "history">,
): { ok: true; answer: ChatAnswer } | { ok: false; reason: string } {
  const byCode = new Map(facts.products.map(({ code, fact }) => [code, fact]));
  const written = neutralWords(withoutStartDates(plainDays(output.text, facts), facts), input)
    .replace(LINK, "")
    .replace(/\(?\b(p\d)\b\)?/g, (whole, code: string) => byCode.get(code)?.title ?? whole)
    .replace(/[*_#`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!written) return { ok: false, reason: "empty" };

  const offTopic = output.topic === "off_topic";
  const picked = offTopic ? [] : [...new Set(output.products)].flatMap((code) => byCode.get(code) ?? []);
  const bestSellers = facts.popular && (output.topic === "products" || output.topic === "unknown");
  // "What do you sell?" always shows something, even when the model only talks about it.
  const products = !picked.length && (bestSellers || (facts.browse && output.topic === "products")) ? facts.products.map(({ fact }) => fact).filter((fact) => fact.available !== false).slice(0, 4) : picked;

  const ours = OUR_WORDS[answerLanguage(input.text)];
  let text = bestSellers ? `${ours.bestSellers}${products.length ? ours.someProducts : ""}.` : written;
  const wrong = wrongNumber(text, facts, input);
  if (wrong) {
    // The cards already show the right price, so they stay and only the sentence goes. Not for delivery, returns or times: no card answers those.
    if (wrong === "time" || output.topic !== "products" || !picked.length || facts.topics.size > 0) return { ok: false, reason: `wrong_${wrong}` };
    text = `${facts.overBudget ? ours.overBudget : ""}${ours.closest}${picked.some(({ price }) => price === null) ? ours.onPage : ours.onCard}`;
  }
  return {
    ok: true,
    answer: {
      kind: "ai",
      ...(wrong && { refused: `wrong_${wrong}` }),
      text: withoutStockClaims(text, input.text, products, answerLanguage(input.text)),
      topic: output.topic,
      products,
      delivery: offTopic || !facts.delivery?.area ? null : facts.delivery,
      handoff: facts.info.hasWhatsapp && (output.needsHuman || output.topic === "unknown"),
    },
  };
}
