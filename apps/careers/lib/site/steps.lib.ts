import { checkAnswers, type FormDefinition, type FormSection, type RawAnswers } from "@workspace/lib/careers";

/** The sections that have something to ask with these answers, each with only its shown questions. */
export function shownSections(form: FormDefinition, raw: RawAnswers): FormSection[] {
  const { shown } = checkAnswers(form, raw);
  return form.sections.map((section) => ({ ...section, questions: section.questions.filter(({ id }) => shown.has(id)) })).filter(({ questions }) => questions.length > 0);
}

/** The pages of the form: the person's details with the first section, then a page per section. One page when the form has no steps. */
export function formPages(form: FormDefinition, raw: RawAnswers): FormSection[][] {
  const sections = shownSections(form, raw);
  if (!form.steps || sections.length < 2) return [sections];
  return sections.map((section) => [section]);
}
