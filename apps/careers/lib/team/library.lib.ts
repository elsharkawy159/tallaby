import { newQuestion, type Criterion, type Question, type QuestionType, type Words } from "@workspace/lib/careers";

/* Ready-made questions and scorecards. They are copied into a job, so changing one here changes no job. */

export const w = (ar: string, en: string): Words => ({ ar, en });
export type Ready = { type: QuestionType; label: Words; options?: Words[]; allowOther?: boolean; min?: number; max?: number };

const READY = {
  b2b: { type: "yes_no", label: w("هل عملت في مبيعات الشركات من قبل؟", "Do you have B2B sales experience?") },
  sales_years: { type: "number", label: w("كم سنة عملت في المبيعات؟", "How many years have you worked in sales?"), min: 0, max: 50 },
  channels: { type: "multiple_choice", label: w("ما قنوات البيع التي استخدمتها؟", "Which sales channels have you used?"), options: [w("واتساب", "WhatsApp"), w("مكالمات هاتفية", "Phone calls"), w("زيارات ميدانية", "Field visits"), w("وسائل التواصل الاجتماعي", "Social media")], allowOther: true },
  ecommerce: { type: "yes_no", label: w("هل عملت في التجارة الإلكترونية من قبل؟", "Have you worked in e-commerce before?") },
  four_hours: { type: "yes_no", label: w("هل يمكنك العمل 4 ساعات يوميًا؟", "Can you work four hours a day?") },
  why: { type: "long_text", label: w("لماذا تريد العمل في طلبي؟", "Why would you like to join Tallaby?"), max: 2000 },
  english: { type: "rating", label: w("ما مستواك في اللغة الإنجليزية؟", "How good is your English?"), max: 5 },
  project: { type: "long_text", label: w("احكِ لنا عن عمل تفخر به.", "Tell us about work you're proud of."), max: 2000 },
} as const satisfies Record<string, Ready>;
export type ReadyKey = keyof typeof READY;
export const READY_KEYS = Object.keys(READY) as ReadyKey[];
export const readyLabel = (key: ReadyKey): Words => READY[key].label;

export const readyQuestion = (key: ReadyKey, newId: () => string): Question => makeQuestion(READY[key], newId);
export function makeQuestion({ type, label, ...ready }: Ready, newId: () => string): Question {
  return newQuestion(type, newId, { label, min: ready.min ?? null, max: ready.max ?? null, allowOther: ready.allowOther ?? false, ...(ready.options ? { options: ready.options.map((option) => ({ id: newId(), label: option })) } : {}) });
}

const SCORECARDS = {
  sales: [
    [w("خبرة المبيعات", "Sales experience"), 25],
    [w("التواصل", "Communication"), 25],
    [w("التفاوض", "Negotiation"), 20],
    [w("معرفة التجارة الإلكترونية", "E-commerce knowledge"), 15],
    [w("حل المشكلات", "Problem-solving"), 15],
  ],
  engineering: [
    [w("المعرفة التقنية", "Technical knowledge"), 25],
    [w("حل المشكلات", "Problem-solving"), 20],
    [w("جودة الكود", "Code quality"), 20],
    [w("تصميم الأنظمة", "System design"), 15],
    [w("التواصل", "Communication"), 10],
    [w("الخبرة المناسبة", "Relevant experience"), 10],
  ],
} as const satisfies Record<string, readonly (readonly [Words, number])[]>;
export type ScorecardKey = keyof typeof SCORECARDS;
export const SCORECARD_KEYS = Object.keys(SCORECARDS) as ScorecardKey[];

/** A criterion has one name, in the language of whoever adds it. */
export const readyScorecard = (key: ScorecardKey, locale: string, newId: () => string): Criterion[] => makeScorecard(SCORECARDS[key], locale, newId);
export const makeScorecard = (criteria: readonly (readonly [Words, number])[], locale: string, newId: () => string): Criterion[] => criteria.map(([name, weight]) => ({ id: newId(), name: locale === "en" ? name.en : name.ar, description: "", weight, explain: false }));
