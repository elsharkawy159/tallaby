/**
 * Application forms (0244): what HR builds, what an applicant fills in, and the
 * rules both sides share. Pure: the builder, the page and the server use the same
 * code, and the server's answer is the one that counts.
 *
 * Name, email and phone are always asked and are not in here. Questions and
 * options keep their id for life, so an answer can always be read again.
 */
import { z } from "zod";
import { isUuid, latinDigits, say, wordsSchema, type Words } from "./careers.lib";

export const QUESTION_TYPES = [
  "short_text", "long_text", "single_choice", "multiple_choice", "dropdown", "yes_no", "checkbox",
  "number", "salary", "date", "email", "phone", "url", "rating", "file", "info",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const FILE_KINDS = ["pdf", "word", "image"] as const;
export type FileKind = (typeof FILE_KINDS)[number];
export const MAX_FILE_MB = 10;
const ENDINGS: Readonly<Record<FileKind, string>> = { pdf: ".pdf", word: ".doc,.docx", image: ".jpg,.jpeg,.png" };
/** For the file picker. The server looks at the bytes, not the name. */
export const acceptOf = (kinds: readonly FileKind[]) => kinds.map((kind) => ENDINGS[kind]).join(",");

/** Fields that mean the same on every job, so they can be compared between jobs. */
export const STANDARD_FIELDS = ["cv", "location", "linkedin", "portfolio", "website", "expected_salary", "notice_period", "start_date", "experience_years"] as const;
export type StandardField = (typeof STANDARD_FIELDS)[number];

const LIMITS = { sections: 15, questions: 60, options: 30, rules: 5 } as const;
const TEXT_MAX: Partial<Record<QuestionType, number>> = { short_text: 300, long_text: 5000, email: 254, phone: 32, url: 500 };
/** The option "Other" of every choice that allows it. */
export const OTHER_OPTION = "00000000-0000-4000-8000-00000000000f";

/* ── Comparing an answer ───────────────────────────────────────────────── */

export const OPERATORS = ["equals", "not_equals", "contains", "not_contains", "any", "all", "gt", "gte", "lt", "lte", "between", "answered", "unanswered"] as const;
export type Operator = (typeof OPERATORS)[number];

const ORDERED: Operator[] = ["equals", "not_equals", "gt", "gte", "lt", "lte", "between", "answered", "unanswered"];
const WORDED: Operator[] = ["contains", "not_contains", "equals", "not_equals", "answered", "unanswered"];
export const OPERATORS_OF: Readonly<Record<QuestionType, readonly Operator[]>> = {
  short_text: WORDED, long_text: ["contains", "not_contains", "answered", "unanswered"], email: WORDED, phone: WORDED, url: WORDED,
  single_choice: ["any", "not_equals", "answered", "unanswered"],
  dropdown: ["any", "not_equals", "answered", "unanswered"],
  multiple_choice: ["any", "all", "not_contains", "answered", "unanswered"],
  yes_no: ["equals", "answered", "unanswered"],
  checkbox: ["equals"],
  number: ORDERED, salary: ORDERED, rating: ORDERED, date: ORDERED,
  file: ["answered", "unanswered"],
  info: [],
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (value: unknown): value is string => {
  if (typeof value !== "string" || !DATE_RE.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
};

/** `value` by operator: options for any/all and choices, `[from, to]` for between, true or false for yes/no, else one text, number or date. */
export const comparisonSchema = z.object({
  op: z.enum(OPERATORS),
  value: z.union([z.string().max(300), z.number(), z.boolean(), z.array(z.string().max(60)).max(LIMITS.options + 1), z.tuple([z.number(), z.number()])]).optional(),
});
export type Comparison = z.infer<typeof comparisonSchema>;

export const isChoice = (type: QuestionType) => type === "single_choice" || type === "dropdown" || type === "multiple_choice";
export const isNumeric = (type: QuestionType) => type === "number" || type === "salary" || type === "rating";
export const isWritten = (type: QuestionType) => type in TEXT_MAX;

/** Can this comparison be made against this question's answers? */
export function comparisonFits(question: Pick<Question, "type" | "options" | "allowOther">, { op, value }: Comparison): boolean {
  if (!OPERATORS_OF[question.type].includes(op)) return false;
  if (op === "answered" || op === "unanswered") return true;
  if (isChoice(question.type)) {
    const known = optionIds(question);
    return Array.isArray(value) && value.length > 0 && value.every((id) => known.includes(String(id)));
  }
  if (question.type === "yes_no" || question.type === "checkbox") return typeof value === "boolean";
  if (op === "between") {
    if (!Array.isArray(value) || value.length !== 2) return false;
    const [from, to] = value;
    if (question.type === "date") return isDate(from) && isDate(to) && from <= to;
    return typeof from === "number" && typeof to === "number" && Number.isFinite(from) && Number.isFinite(to) && from <= to;
  }
  if (question.type === "date") return isDate(value);
  if (isNumeric(question.type)) return typeof value === "number" && Number.isFinite(value);
  return typeof value === "string" && value.trim() !== "";
}

/* ── The form ──────────────────────────────────────────────────────────── */

export const questionSchema = z.object({
  id: z.uuid(),
  type: z.enum(QUESTION_TYPES),
  standard: z.enum(STANDARD_FIELDS).nullable().default(null),
  label: wordsSchema(300),
  description: wordsSchema(2000).default({ ar: "", en: "" }),
  placeholder: wordsSchema(150).default({ ar: "", en: "" }),
  required: z.boolean().default(false),
  options: z.array(z.object({ id: z.uuid(), label: wordsSchema(150) })).max(LIMITS.options).default([]),
  allowOther: z.boolean().default(false),
  /** Lowest and highest number; for text, how many characters; for a rating, `max` is its top. */
  min: z.number().min(-1e9).max(1e9).nullable().default(null),
  max: z.number().min(-1e9).max(1e9).nullable().default(null),
  fileKinds: z.array(z.enum(FILE_KINDS)).default(["pdf", "word"]),
  maxMb: z.number().int().min(1).max(MAX_FILE_MB).default(MAX_FILE_MB),
  /** Shown only when these answers were given. */
  showIf: z.object({ match: z.enum(["all", "any"]), rules: z.array(comparisonSchema.extend({ questionId: z.uuid() })).min(1).max(LIMITS.rules) }).nullable().default(null),
  /** What the team would like, for the team's eyes only. It decides nothing. */
  preferred: comparisonSchema.nullable().default(null),
});
export type Question = z.infer<typeof questionSchema>;

export const formSchema = z.object({
  /** One section per step, instead of one long page. */
  steps: z.boolean().default(false),
  sections: z.array(z.object({ id: z.uuid(), title: wordsSchema(120).default({ ar: "", en: "" }), questions: z.array(questionSchema).max(LIMITS.questions) })).min(1).max(LIMITS.sections),
});
export type FormDefinition = z.infer<typeof formSchema>;
export type FormSection = FormDefinition["sections"][number];

export const questionsOf = (form: FormDefinition): Question[] => form.sections.flatMap(({ questions }) => questions);
export const optionIds = ({ options, allowOther }: Pick<Question, "options" | "allowOther">) => [...options.map(({ id }) => id), ...(allowOther ? [OTHER_OPTION] : [])];

export type FormProblem = "no_label" | "no_options" | "option_label" | "limits" | "condition" | "preferred" | "duplicate" | "type_changed" | "too_many" | "file_kinds";

const sameType = (a: QuestionType, b: QuestionType) => a === b || (a !== "multiple_choice" && b !== "multiple_choice" && isChoice(a) && isChoice(b));

/** What stops a form from going live, by question. `before`: questions applicants already answered. */
export function formProblems(form: FormDefinition, before: readonly Question[] = []): { questionId: string; problem: FormProblem }[] {
  const problems: { questionId: string; problem: FormProblem }[] = [];
  const questions = questionsOf(form);
  const old = new Map(before.map((question) => [question.id, question]));
  const earlier = new Map<string, Question>();
  const standards = new Set<string>();
  questions.forEach((question, index) => {
    const add = (problem: FormProblem) => problems.push({ questionId: question.id, problem });
    if (index === LIMITS.questions) add("too_many");
    if (!say(question.label, "ar") && !(question.type === "info" && say(question.description, "ar"))) add("no_label");
    if (earlier.has(question.id) || (question.standard && standards.has(question.standard))) add("duplicate");
    if (isChoice(question.type)) {
      if (optionIds(question).length < 2) add("no_options");
      else if (question.options.some(({ label }) => !say(label, "ar"))) add("option_label");
      if (new Set(optionIds(question)).size !== optionIds(question).length) add("duplicate");
    }
    if (question.min !== null && question.max !== null && question.min > question.max) add("limits");
    else if (isWritten(question.type) && [question.min, question.max].some((limit) => limit !== null && (limit < 0 || limit > TEXT_MAX[question.type]!))) add("limits");
    else if (question.type === "rating" && (ratingTop(question) < 2 || ratingTop(question) > 10)) add("limits");
    if (question.type === "file" && question.fileKinds.length === 0) add("file_kinds");
    if (question.showIf?.rules.some((rule) => !earlier.has(rule.questionId) || !comparisonFits(earlier.get(rule.questionId)!, rule))) add("condition");
    if (question.preferred && !comparisonFits(question, question.preferred)) add("preferred");
    const was = old.get(question.id);
    if (was && (!sameType(was.type, question.type) || was.standard !== question.standard)) add("type_changed");
    earlier.set(question.id, question);
    if (question.standard) standards.add(question.standard);
  });
  return problems;
}

/** The same form with new ids everywhere, for another job. */
export function cloneForm(form: FormDefinition, newId: () => string): FormDefinition {
  const ids = new Map<string, string>([[OTHER_OPTION, OTHER_OPTION]]);
  const fresh = (id: string) => ids.get(id) ?? ids.set(id, newId()).get(id)!;
  const comparison = <T extends Comparison>(rule: T): T => ({ ...rule, ...(Array.isArray(rule.value) ? { value: rule.value.map((item) => (isUuid(item) ? fresh(item) : item)) as Comparison["value"] } : {}) });
  return {
    ...form,
    sections: form.sections.map((section) => ({
      ...section,
      id: newId(),
      questions: section.questions.map((question) => ({
        ...question,
        id: fresh(question.id),
        options: question.options.map((option) => ({ ...option, id: fresh(option.id) })),
        showIf: question.showIf && { ...question.showIf, rules: question.showIf.rules.map((rule) => ({ ...comparison(rule), questionId: fresh(rule.questionId) })) },
        preferred: question.preferred && comparison(question.preferred),
      })),
    })),
  };
}

/** Every question the versions of a form ever had, newest wording first, with every option anyone could pick. */
export function mergeForms(newestFirst: readonly FormDefinition[]): Question[] {
  const all = new Map<string, Question>();
  for (const form of newestFirst)
    for (const question of questionsOf(form)) {
      const known = all.get(question.id);
      if (!known) all.set(question.id, { ...question, options: [...question.options] });
      else {
        known.options.push(...question.options.filter(({ id }) => !known.options.some((option) => option.id === id)));
        known.allowOther ||= question.allowOther;
      }
    }
  return [...all.values()].filter(({ type }) => type !== "info");
}

/* ── Ready-made questions ──────────────────────────────────────────────── */

const blank = { ar: "", en: "" };
export const newQuestion = (type: QuestionType, newId: () => string, over: Partial<Question> = {}): Question => ({
  id: newId(), type, standard: null, label: blank, description: blank, placeholder: blank, required: false,
  options: isChoice(type) ? [{ id: newId(), label: blank }, { id: newId(), label: blank }] : [],
  allowOther: false, min: null, max: type === "rating" ? 5 : null, fileKinds: ["pdf", "word"], maxMb: MAX_FILE_MB, showIf: null, preferred: null, ...over,
});

const STANDARD: Readonly<Record<StandardField, { type: QuestionType; label: Words; options?: Words[]; min?: number }>> = {
  cv: { type: "file", label: { ar: "السيرة الذاتية", en: "CV" } },
  location: { type: "short_text", label: { ar: "مكان السكن", en: "Where do you live?" } },
  linkedin: { type: "url", label: { ar: "حساب LinkedIn", en: "LinkedIn profile" } },
  portfolio: { type: "url", label: { ar: "رابط أعمالك", en: "Portfolio link" } },
  website: { type: "url", label: { ar: "موقعك الشخصي", en: "Personal website" } },
  expected_salary: { type: "salary", label: { ar: "الراتب الشهري المتوقع", en: "Expected monthly salary" }, min: 0 },
  notice_period: {
    type: "single_choice", label: { ar: "متى يمكنك ترك عملك الحالي؟", en: "Notice period" },
    options: [{ ar: "فورًا", en: "Immediately" }, { ar: "خلال أسبوعين", en: "Within 2 weeks" }, { ar: "خلال شهر", en: "Within a month" }, { ar: "أكثر من شهر", en: "More than a month" }],
  },
  start_date: { type: "date", label: { ar: "متى يمكنك البدء؟", en: "When can you start?" } },
  experience_years: { type: "number", label: { ar: "سنوات الخبرة", en: "Years of experience" }, min: 0 },
};

export function standardQuestion(field: StandardField, newId: () => string): Question {
  const { type, label, options, min } = STANDARD[field];
  return newQuestion(type, newId, { standard: field, label, min: min ?? null, required: field === "cv", ...(options ? { options: options.map((words) => ({ id: newId(), label: words })) } : {}) });
}
export const standardLabel = (field: StandardField): Words => STANDARD[field].label;
export const standardType = (field: StandardField): QuestionType => STANDARD[field].type;

export const defaultForm = (newId: () => string): FormDefinition => ({ steps: false, sections: [{ id: newId(), title: blank, questions: [standardQuestion("cv", newId)] }] });

/* ── Answers ───────────────────────────────────────────────────────────── */

/** What the page sends for one question. */
export const rawAnswerSchema = z.object({
  text: z.string().max(6000).optional(),
  options: z.array(z.string().max(60)).max(LIMITS.options + 1).optional(),
  yes: z.boolean().optional(),
  file: z.object({ id: z.uuid(), secret: z.string().max(100), name: z.string().max(200).default("") }).optional(),
});
export type RawAnswer = z.infer<typeof rawAnswerSchema>;
export type RawAnswers = Record<string, RawAnswer | undefined>;

/** A stored answer: only the fields of its type are set. */
export type Answer = { text?: string; number?: number; date?: string; yes?: boolean; options?: string[]; fileId?: string };
export type AnswerProblem = "required" | "invalid" | "too_short" | "too_long" | "too_low" | "too_high" | "other_text";

export const ratingTop = ({ max }: Pick<Question, "max">) => max ?? 5;

/** Reads "3,500", "٣٥٠٠" or "3500.5"; null when it isn't a number. */
export function readNumber(text: string): number | null {
  const plain = latinDigits(text).replace(/٬/g, ",").replace(/٫/g, ".").trim();
  if (!/^-?(\d+|\d{1,3}(,\d{3})+)(\.\d+)?$/.test(plain)) return null;
  const number = Number(plain.replace(/,/g, ""));
  return Number.isFinite(number) && Math.abs(number) < 1e11 ? Math.round(number * 100) / 100 : null;
}

function readUrl(text: string): string | null {
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return (url.protocol === "https:" || url.protocol === "http:") && url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
}

/** The stored form of one answer, null when nothing was answered, or what is wrong with it. */
export function readAnswer(question: Question, raw: RawAnswer | undefined): { answer: Answer | null } | { problem: AnswerProblem } {
  const text = raw?.text?.trim() ?? "";
  const empty = () => (question.required ? ({ problem: "required" } as const) : { answer: null });
  switch (question.type) {
    case "info":
      return { answer: null };
    case "checkbox":
      return question.required && !raw?.yes ? { problem: "required" } : { answer: { yes: raw?.yes === true } };
    case "yes_no":
      return raw?.yes === undefined ? empty() : { answer: { yes: raw.yes } };
    case "file":
      return raw?.file ? { answer: { fileId: raw.file.id } } : empty();
    case "date":
      if (!text) return empty();
      return isDate(text) ? { answer: { date: text } } : { problem: "invalid" };
    case "number":
    case "salary":
    case "rating": {
      if (!text) return empty();
      const number = readNumber(text);
      if (number === null || (question.type === "rating" && !Number.isInteger(number))) return { problem: "invalid" };
      const [lowest, highest] = question.type === "rating" ? [1, ratingTop(question)] : [question.min ?? (question.type === "salary" ? 0 : null), question.max];
      if (lowest !== null && number < lowest) return { problem: "too_low" };
      if (highest !== null && number > highest) return { problem: "too_high" };
      return { answer: { number } };
    }
    case "single_choice":
    case "dropdown":
    case "multiple_choice": {
      const picked = [...new Set(raw?.options ?? [])];
      if (picked.length === 0) return empty();
      if (picked.some((id) => !optionIds(question).includes(id)) || (question.type !== "multiple_choice" && picked.length > 1)) return { problem: "invalid" };
      if (!picked.includes(OTHER_OPTION)) return { answer: { options: picked } };
      if (!text) return { problem: "other_text" };
      return text.length > 300 ? { problem: "too_long" } : { answer: { options: picked, text } };
    }
    default: {
      if (!text) return empty();
      if (text.length < (question.min ?? 0)) return { problem: "too_short" };
      if (text.length > (question.max ?? TEXT_MAX[question.type]!)) return { problem: "too_long" };
      if (question.type === "email" && !z.email().safeParse(text).success) return { problem: "invalid" };
      if (question.type === "phone" && !/^\+?[\d\s()-]{6,32}$/.test(latinDigits(text))) return { problem: "invalid" };
      if (question.type !== "url") return { answer: { text } };
      const url = readUrl(text);
      return url ? { answer: { text: url } } : { problem: "invalid" };
    }
  }
}

/** Does the answer meet the comparison? null: it wasn't answered, so nobody knows. */
export function compareAnswer(answer: Answer | null | undefined, { op, value }: Comparison): boolean | null {
  const has = !!answer && Object.values(answer).some((field) => field !== undefined);
  if (op === "answered") return has;
  if (op === "unanswered") return !has;
  if (!has) return null;
  if (answer.options) {
    const wanted = Array.isArray(value) ? value.map(String) : [];
    const picked = answer.options;
    if (op === "all") return wanted.every((id) => picked.includes(id));
    const some = wanted.some((id) => picked.includes(id));
    return op === "any" || op === "equals" ? some : !some;
  }
  if (answer.yes !== undefined) return answer.yes === value;
  const mine = answer.number ?? answer.date;
  if (mine !== undefined) {
    if (op === "between") return Array.isArray(value) && mine >= value[0]! && mine <= value[1]!;
    const other = value as typeof mine;
    return { equals: mine === other, not_equals: mine !== other, gt: mine > other, gte: mine >= other, lt: mine < other, lte: mine <= other }[op as "equals"] ?? null;
  }
  const [words, looked] = [(answer.text ?? "").toLowerCase(), String(value ?? "").trim().toLowerCase()];
  return { equals: words === looked, not_equals: words !== looked, contains: words.includes(looked), not_contains: !words.includes(looked) }[op as "equals"] ?? null;
}

/**
 * Goes through the form in order. A question whose condition isn't met is not
 * asked: what was typed in it is dropped, and it can't be required.
 */
export function checkAnswers(form: FormDefinition, raw: RawAnswers): { answers: Map<string, Answer>; problems: Record<string, AnswerProblem>; shown: Set<string> } {
  const answers = new Map<string, Answer>();
  const problems: Record<string, AnswerProblem> = {};
  const shown = new Set<string>();
  for (const question of questionsOf(form)) {
    const { showIf } = question;
    if (showIf) {
      const met = (rule: (typeof showIf.rules)[number]) => compareAnswer(answers.get(rule.questionId), rule) === true;
      if (!(showIf.match === "all" ? showIf.rules.every(met) : showIf.rules.some(met))) continue;
    }
    shown.add(question.id);
    const read = readAnswer(question, raw[question.id]);
    if ("problem" in read) problems[question.id] = read.problem;
    else if (read.answer) answers.set(question.id, read.answer);
  }
  return { answers, problems, shown };
}

/** How the answers meet what the team would like. Facts for a person to read, never a decision. */
export type Matches = { questionId: string; result: "yes" | "no" | "unknown" }[];
export const preferredMatches = (questions: readonly Question[], answers: ReadonlyMap<string, Answer>): Matches =>
  questions.flatMap(({ id, preferred }) => {
    if (!preferred) return [];
    const met = compareAnswer(answers.get(id), preferred);
    return [{ questionId: id, result: met === null ? ("unknown" as const) : met ? ("yes" as const) : ("no" as const) }];
  });

/** Answers that are a way to reach the person, or what they want to earn. */
export const isContactQuestion = ({ type }: Pick<Question, "type">) => type === "email" || type === "phone";
export const isSalaryQuestion = ({ type }: Pick<Question, "type">) => type === "salary";
