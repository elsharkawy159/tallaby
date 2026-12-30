import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { checkAnswers, cloneForm, compareAnswer, comparisonFits, defaultForm, formProblems, mergeForms, newQuestion, OTHER_OPTION, preferredMatches, questionsOf, readAnswer, readNumber, standardQuestion, type FormDefinition, type Question } from "./form.lib";

const id = () => randomUUID();
const label = { ar: "سؤال", en: "Question" };
const ask = (type: Question["type"], over: Partial<Question> = {}) => newQuestion(type, id, { label, ...over });
const form = (...questions: Question[]): FormDefinition => ({ steps: false, sections: [{ id: id(), title: { ar: "", en: "" }, questions }] });
const choice = (type: Question["type"], over: Partial<Question> = {}) => ask(type, { options: ["أ", "ب", "ج"].map((ar) => ({ id: id(), label: { ar, en: "" } })), ...over });

describe("reading an answer", () => {
  it("reads numbers as people type them", () => {
    expect(["3500", "3,500", "٣٥٠٠", "٣٬٥٠٠", "3500.555", "-2"].map(readNumber)).toEqual([3500, 3500, 3500, 3500, 3500.56, -2]);
    expect(["", "3,50", "abc", "1e5", "5 years"].map(readNumber)).toEqual([null, null, null, null, null]);
  });

  it("keeps numbers and ratings in their limits", () => {
    const number = ask("number", { min: 1, max: 10 });
    expect(readAnswer(number, { text: "0" })).toEqual({ problem: "too_low" });
    expect(readAnswer(number, { text: "11" })).toEqual({ problem: "too_high" });
    expect(readAnswer(ask("salary"), { text: "-1" })).toEqual({ problem: "too_low" });
    expect(readAnswer(ask("rating"), { text: "6" })).toEqual({ problem: "too_high" });
    expect(readAnswer(ask("rating"), { text: "2.5" })).toEqual({ problem: "invalid" });
  });

  it("takes only options that exist, and asks what Other is", () => {
    const one = choice("single_choice", { allowOther: true });
    const [a, b] = one.options.map((option) => option.id);
    expect(readAnswer(one, { options: [a!] })).toEqual({ answer: { options: [a] } });
    expect(readAnswer(one, { options: [a!, b!] })).toEqual({ problem: "invalid" });
    expect(readAnswer(one, { options: [id()] })).toEqual({ problem: "invalid" });
    expect(readAnswer(one, { options: [OTHER_OPTION] })).toEqual({ problem: "other_text" });
    expect(readAnswer(one, { options: [OTHER_OPTION], text: "x" })).toEqual({ answer: { options: [OTHER_OPTION], text: "x" } });
    expect(readAnswer(choice("single_choice"), { options: [OTHER_OPTION] })).toEqual({ problem: "invalid" });
  });

  it("refuses impossible dates and links that aren't web pages", () => {
    expect(readAnswer(ask("date"), { text: "2027-02-30" })).toEqual({ problem: "invalid" });
    expect(readAnswer(ask("url"), { text: "javascript:alert(1)" })).toEqual({ problem: "invalid" });
    expect(readAnswer(ask("url"), { text: "linkedin.com/in/x" })).toEqual({ answer: { text: "https://linkedin.com/in/x" } });
  });

  it("wants a required box ticked, and an optional one is a no", () => {
    expect(readAnswer(ask("checkbox", { required: true }), { yes: false })).toEqual({ problem: "required" });
    expect(readAnswer(ask("checkbox"), undefined)).toEqual({ answer: { yes: false } });
  });
});

describe("conditions", () => {
  const first = ask("yes_no", { required: true });
  const second = ask("number", { required: true, showIf: { match: "all", rules: [{ questionId: first.id, op: "equals", value: true }] } });
  const third = ask("short_text", { required: true, showIf: { match: "all", rules: [{ questionId: second.id, op: "gt", value: 2 }] } });
  const chain = form(first, second, third);

  it("doesn't ask a hidden question, and drops what was typed in it", () => {
    const { answers, problems } = checkAnswers(chain, { [first.id]: { yes: false }, [second.id]: { text: "9" }, [third.id]: { text: "typed before" } });
    expect(problems).toEqual({});
    expect([...answers.keys()]).toEqual([first.id]);
  });

  it("asks once the condition is met", () => {
    expect(checkAnswers(chain, { [first.id]: { yes: true } }).problems).toEqual({ [second.id]: "required" });
    expect(checkAnswers(chain, { [first.id]: { yes: true }, [second.id]: { text: "3" } }).problems).toEqual({ [third.id]: "required" });
  });

  it("refuses one about a later, missing or unsuitable question", () => {
    const problems = (...questions: Question[]) => formProblems(form(...questions)).map(({ problem }) => problem);
    expect(problems(first, second, third)).toEqual([]);
    expect(problems(second, first)).toEqual(["condition"]);
    expect(problems(second)).toEqual(["condition"]);
    expect(problems(first, ask("number", { showIf: { match: "any", rules: [{ questionId: first.id, op: "gt", value: 1 }] } }))).toEqual(["condition"]);
    const picks = choice("single_choice");
    expect(problems(picks, ask("number", { showIf: { match: "any", rules: [{ questionId: picks.id, op: "any", value: [id()] }] } }))).toEqual(["condition"]);
  });
});

describe("a form's problems", () => {
  const problems = (question: Question, before: Question[] = []) => formProblems(form(question), before).map(({ problem }) => problem);
  it("finds what can't go live", () => {
    expect(problems(newQuestion("short_text", id))).toEqual(["no_label"]);
    expect(problems(ask("dropdown"))).toEqual(["option_label"]);
    expect(problems(ask("dropdown", { options: [] }))).toEqual(["no_options"]);
    expect(problems(ask("number", { min: 5, max: 1 }))).toEqual(["limits"]);
    expect(problems(ask("short_text", { max: 9999 }))).toEqual(["limits"]);
    expect(problems(ask("rating", { max: 50 }))).toEqual(["limits"]);
    expect(problems(ask("yes_no", { preferred: { op: "gt", value: 3 } }))).toEqual(["preferred"]);
    expect(formProblems(form(standardQuestion("cv", id), standardQuestion("cv", id))).map(({ problem }) => problem)).toEqual(["duplicate"]);
    expect(formProblems(defaultForm(id))).toEqual([]);
  });
  it("keeps the meaning of a question people answered", () => {
    const was = ask("number");
    expect(problems({ ...was, type: "date" }, [was])).toEqual(["type_changed"]);
    const list = choice("dropdown");
    expect(problems({ ...list, type: "single_choice" }, [list])).toEqual([]);
  });
});

describe("comparing", () => {
  const picks = choice("multiple_choice");
  const [a, b, c] = picks.options.map((option) => option.id) as [string, string, string];
  it("follows each operator", () => {
    const picked = { options: [a, b] };
    expect(compareAnswer(picked, { op: "all", value: [a, b] })).toBe(true);
    expect(compareAnswer(picked, { op: "all", value: [a, c] })).toBe(false);
    expect(compareAnswer(picked, { op: "any", value: [c, b] })).toBe(true);
    expect(compareAnswer(picked, { op: "not_contains", value: [c] })).toBe(true);
    expect(compareAnswer({ number: 4000 }, { op: "between", value: [3500, 5000] })).toBe(true);
    expect(compareAnswer({ number: 1 }, { op: "gt", value: 1 })).toBe(false);
    expect(compareAnswer({ date: "2027-01-05" }, { op: "lte", value: "2027-01-05" })).toBe(true);
    expect(compareAnswer({ text: "Hello World" }, { op: "contains", value: "world" })).toBe(true);
  });
  it("doesn't know about an answer that isn't there", () => {
    expect(compareAnswer(undefined, { op: "not_equals", value: 1 })).toBeNull();
    expect(compareAnswer(undefined, { op: "unanswered" })).toBe(true);
    const wants = ask("yes_no", { preferred: { op: "equals", value: true } });
    expect(preferredMatches([wants, ask("number")], new Map())).toEqual([{ questionId: wants.id, result: "unknown" }]);
    expect(preferredMatches([wants], new Map([[wants.id, { yes: false }]]))).toEqual([{ questionId: wants.id, result: "no" }]);
  });
  it("checks the value against the question", () => {
    expect(comparisonFits(picks, { op: "any", value: [a] })).toBe(true);
    expect(comparisonFits(picks, { op: "any", value: [id()] })).toBe(false);
    expect(comparisonFits(ask("number"), { op: "between", value: [5, 1] })).toBe(false);
    expect(comparisonFits(ask("date"), { op: "between", value: ["2027-01-01", "2027-02-01"] })).toBe(true);
    expect(comparisonFits(ask("file"), { op: "contains", value: "x" })).toBe(false);
  });
});

describe("copies and versions", () => {
  it("gives a copy new ids that still point at each other", () => {
    const picks = choice("single_choice", { allowOther: true });
    const later = ask("number", { showIf: { match: "all", rules: [{ questionId: picks.id, op: "any", value: [picks.options[0]!.id, OTHER_OPTION] }] } });
    const original = form({ ...picks, preferred: { op: "any", value: [picks.options[1]!.id] } }, later);
    const copy = cloneForm(original, id);
    expect(formProblems(copy)).toEqual([]);
    const [before, after] = [questionsOf(original), questionsOf(copy)];
    expect(after[1]!.showIf!.rules[0]).toEqual({ questionId: after[0]!.id, op: "any", value: [after[0]!.options[0]!.id, OTHER_OPTION] });
    expect(new Set([...before, ...after].map((question) => question.id)).size).toBe(4);
  });
  it("remembers questions and options that were taken out", () => {
    const picks = choice("single_choice");
    const gone = ask("number");
    const merged = mergeForms([form({ ...picks, label: { ar: "جديد", en: "New" }, options: picks.options.slice(1) }), form(picks, gone)]);
    expect(merged.map((question) => question.id)).toEqual([picks.id, gone.id]);
    expect(merged[0]!.label.en).toBe("New");
    expect(merged[0]!.options).toHaveLength(3);
  });
});
