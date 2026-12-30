import { isChoice, isWritten, newQuestion, OTHER_OPTION, questionsOf, say, scorecardSchema, stagesSchema, type FormDefinition, type FormSection, type Question, type QuestionType, type Stage } from "@workspace/lib/careers";
import type { JobInput } from "@workspace/lib/careers/server";

/* Changes to a job in the editor. Pure: each returns a new value. */

const inSections = (form: FormDefinition, change: (section: FormSection) => FormSection): FormDefinition => ({ ...form, sections: form.sections.map(change) });
const inQuestions = (form: FormDefinition, change: (question: Question) => Question): FormDefinition => inSections(form, (section) => ({ ...section, questions: section.questions.map(change) }));

export const updateSection = (form: FormDefinition, id: string, over: Partial<FormSection>) => inSections(form, (section) => (section.id === id ? { ...section, ...over } : section));
export const updateQuestion = (form: FormDefinition, id: string, over: Partial<Question>) => inQuestions(form, (question) => (question.id === id ? { ...question, ...over } : question));
export const addQuestions = (form: FormDefinition, sectionId: string, added: readonly Question[]) => inSections(form, (section) => (section.id === sectionId ? { ...section, questions: [...section.questions, ...added] } : section));

/** Conditions that no longer have a question behind them go with it. */
function withoutLostRules(form: FormDefinition): FormDefinition {
  const known = new Set(questionsOf(form).map(({ id }) => id));
  return inQuestions(form, (question) => {
    if (!question.showIf || question.showIf.rules.every(({ questionId }) => known.has(questionId))) return question;
    const rules = question.showIf.rules.filter(({ questionId }) => known.has(questionId));
    return { ...question, showIf: rules.length > 0 ? { ...question.showIf, rules } : null };
  });
}

export const removeQuestion = (form: FormDefinition, id: string) => withoutLostRules(inSections(form, (section) => ({ ...section, questions: section.questions.filter((question) => question.id !== id) })));
export const removeSection = (form: FormDefinition, id: string) => (form.sections.length > 1 ? withoutLostRules({ ...form, sections: form.sections.filter((section) => section.id !== id) }) : form);

/** A copy right after it, with ids of its own. A standard field is there once, so its copy is a plain question. */
export function duplicateQuestion(form: FormDefinition, id: string, newId: () => string): FormDefinition {
  return inSections(form, (section) => ({
    ...section,
    questions: section.questions.flatMap((question) => {
      if (question.id !== id) return [question];
      const ids = new Map(question.options.map((option) => [option.id, newId()]));
      const preferred = question.preferred && Array.isArray(question.preferred.value) && isChoice(question.type) ? { ...question.preferred, value: question.preferred.value.map((option) => ids.get(String(option)) ?? OTHER_OPTION) } : question.preferred;
      return [question, { ...question, id: newId(), standard: null, options: question.options.map((option) => ({ ...option, id: ids.get(option.id)! })), preferred }];
    }),
  }));
}

export function moveToSection(form: FormDefinition, id: string, sectionId: string): FormDefinition {
  const question = questionsOf(form).find((option) => option.id === id);
  if (!question) return form;
  return inSections(form, (section) => {
    const questions = section.questions.filter((option) => option.id !== id);
    return { ...section, questions: section.id === sectionId ? [...questions, question] : questions };
  });
}

export function moveSection(form: FormDefinition, id: string, by: -1 | 1): FormDefinition {
  const from = form.sections.findIndex((section) => section.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= form.sections.length) return form;
  const sections = [...form.sections];
  [sections[from], sections[to]] = [sections[to]!, sections[from]!];
  return { ...form, sections };
}

/** Another type for the same question: the words stay, and what the new type has no use for starts over. */
export function changeType(question: Question, type: QuestionType, newId: () => string): Question {
  const fresh = newQuestion(type, newId);
  return { ...fresh, id: question.id, label: question.label, description: question.description, placeholder: question.placeholder, required: question.required, showIf: question.showIf, ...(isChoice(type) && isChoice(question.type) ? { options: question.options, allowOther: question.allowOther } : {}), ...(isWritten(type) && isWritten(question.type) ? { min: question.min } : {}) };
}

/** The first stage is where applications arrive, so it stays first. */
export const orderStages = (stages: readonly Stage[]): Stage[] => [...stages.filter(({ kind }) => kind === "applied"), ...stages.filter(({ kind }) => kind !== "applied")];

export type SaveProblem = "slug" | "stages" | "scorecard" | "title";

/** Why the server wouldn't take this yet, even as a draft: something half typed. */
export function saveProblem(input: JobInput): SaveProblem | null {
  if (!say(input.title, "ar")) return "title";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(input.slug)) return "slug";
  if (!stagesSchema.safeParse(input.stages).success) return "stages";
  if (!scorecardSchema.safeParse(input.scorecard).success) return "scorecard";
  return null;
}
