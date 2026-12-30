import { randomUUID as id } from "node:crypto";
import { describe, expect, it } from "vitest";
import { DEFAULT_STAGES, formProblems, newQuestion, OTHER_OPTION, questionsOf, standardQuestion, type FormDefinition } from "@workspace/lib/careers";
import { addQuestions, changeType, duplicateQuestion, moveSection, moveToSection, orderStages, removeQuestion, removeSection } from "./editor.lib";

const words = (ar: string) => ({ ar, en: "" });
const sells = newQuestion("yes_no", id, { label: words("مبيعات؟") });
const years = newQuestion("number", id, { label: words("كم سنة؟"), showIf: { match: "all", rules: [{ questionId: sells.id, op: "equals", value: true }] } });
const one = { id: id(), title: words("أ"), questions: [sells, years] };
const two = { id: id(), title: words("ب"), questions: [] };
const form: FormDefinition = { steps: true, sections: [one, two] };

describe("the form builder", () => {
  it("a deleted question takes the conditions about it along", () => {
    const left = removeQuestion(form, sells.id);
    expect(questionsOf(left)).toEqual([{ ...years, showIf: null }]);
    expect(formProblems(left)).toEqual([]);
    expect(questionsOf(removeSection({ ...form, sections: [{ ...one, questions: [sells] }, { ...two, questions: [years] }] }, one.id))[0]!.showIf).toBeNull();
  });

  it("the last section stays", () => {
    const single = { ...form, sections: [one] };
    expect(removeSection(single, one.id)).toBe(single);
  });

  it("a copy has ids of its own, also in what is preferred", () => {
    const pick = newQuestion("single_choice", id, { label: words("؟"), allowOther: true });
    pick.preferred = { op: "any", value: [pick.options[0]!.id, OTHER_OPTION] };
    const copied = questionsOf(duplicateQuestion(addQuestions(form, two.id, [pick, standardQuestion("cv", id)]), pick.id, id));
    const copy = copied[3]!;
    expect(copy.preferred!.value).toEqual([copy.options[0]!.id, OTHER_OPTION]);
    expect(new Set(copied.map((question) => question.id)).size).toBe(5);
  });

  it("moves questions and sections", () => {
    expect(moveToSection(form, sells.id, two.id).sections.map(({ questions }) => questions.length)).toEqual([1, 1]);
    // The condition now looks at a later question: the form says so.
    expect(formProblems(moveToSection(form, sells.id, two.id))).toEqual([{ questionId: years.id, problem: "condition" }]);
    expect(moveSection(form, two.id, -1).sections[0]!.id).toBe(two.id);
    expect(moveSection(form, one.id, -1)).toBe(form);
  });

  it("another type keeps the words, and the choices when both have them", () => {
    const pick = newQuestion("single_choice", id, { label: words("؟") });
    expect(changeType(pick, "dropdown", id).options).toBe(pick.options);
    expect(changeType(pick, "number", id)).toMatchObject({ id: pick.id, label: pick.label, options: [], type: "number" });
  });
});

it("new applications always arrive in the first stage", () => {
  const stages = DEFAULT_STAGES.map((stage) => ({ ...stage, id: id() }));
  expect(orderStages([stages[1]!, stages[0]!, stages[2]!]).map(({ kind }) => kind)).toEqual(["applied", "review", "shortlisted"]);
});
