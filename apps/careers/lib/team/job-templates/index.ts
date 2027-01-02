import { DEFAULT_STAGES, standardQuestion, type Question, type Words } from "@workspace/lib/careers";
import type { JobStart } from "@workspace/lib/careers/server";
import { makeQuestion, makeScorecard, readyQuestion, w } from "../library.lib";
import { MARKETING } from "./marketing";
import { PRODUCT } from "./product";
import { SALES } from "./sales";
import { SUPPORT } from "./support";
import type { JobTemplate } from "./types";

/* Ready-made jobs. Each is copied into a new draft, so changing one here changes no job. */

const GROUPS = { sales: SALES, support: SUPPORT, marketing: MARKETING, product: PRODUCT } as const satisfies Record<string, Record<string, JobTemplate>>;
export type TemplateGroup = { key: keyof typeof GROUPS; templates: { key: string; title: Words }[] };

export const JOB_TEMPLATES: ReadonlyMap<string, JobTemplate> = new Map(Object.values(GROUPS).flatMap((group) => Object.entries<JobTemplate>(group)));

/** The names only, for the list people pick from. */
export const templateGroups = (): TemplateGroup[] =>
  (Object.keys(GROUPS) as TemplateGroup["key"][]).map((key) => ({ key, templates: Object.entries<JobTemplate>(GROUPS[key]).map(([template, { title }]) => ({ key: template, title })) }));

const HEADINGS = {
  about: w("عن الوظيفة", "About the role"),
  doing: w("ماذا ستفعل؟", "What you'll do"),
  need: w("ما نبحث عنه", "What we're looking for"),
  plus: w("يفضل أيضًا", "Nice to have"),
  offer: w("ما نقدمه", "What we offer"),
};

/** In every job. Only what the owner confirmed (2027-01-02). */
const OFFER = [
  w("عمل عن بُعد من أي مكان في مصر.", "Remote work from anywhere in Egypt."),
  w("ساعات عمل مرنة، مع ساعات قليلة مشتركة للفريق.", "Flexible hours, with a few shared hours for the team."),
  w("إجازة سنوية مدفوعة وعطلات رسمية.", "Paid annual leave and official holidays."),
];

function describe({ about, doing, need, plus }: JobTemplate, language: keyof Words): string {
  const heading = (key: keyof typeof HEADINGS) => `<h2>${HEADINGS[key][language]}</h2>`;
  const list = (items: readonly Words[]) => `<ul>${items.map((item) => `<li><p>${item[language]}</p></li>`).join("")}</ul>`;
  return [heading("about"), `<p>${about[language]}</p>`, heading("doing"), list(doing), heading("need"), list(need), heading("plus"), list(plus), heading("offer"), list(OFFER)].join("");
}

/** A new draft's content from a template, with new ids. Pay stays empty and hidden. */
export function jobFromTemplate(template: JobTemplate, locale: string, newId: () => string): JobStart {
  const { department, title, link, ask, test, scorecard } = template;
  const must = (question: Question): Question => ({ ...question, required: true });
  const questions = [
    must(standardQuestion("cv", newId)),
    { ...standardQuestion(link, newId), required: link === "portfolio" },
    must(standardQuestion("experience_years", newId)),
    // Nobody is made to tick a box; it is a yes or a no.
    ...ask.map((item) => (typeof item === "string" ? readyQuestion(item, newId) : makeQuestion(item, newId))).map((question) => (question.type === "checkbox" ? question : must(question))),
    must(standardQuestion("expected_salary", newId)),
    must(standardQuestion("notice_period", newId)),
  ];
  return {
    title,
    department,
    description: { ar: describe(template, "ar"), en: describe(template, "en") },
    workplaceType: "remote",
    form: { steps: false, sections: [{ id: newId(), title: { ar: "", en: "" }, questions }] },
    stages: DEFAULT_STAGES.map((stage) => (stage.kind === "assessment" ? { ...stage, name: test } : stage)),
    scorecard: makeScorecard(scorecard, locale, newId),
  };
}
