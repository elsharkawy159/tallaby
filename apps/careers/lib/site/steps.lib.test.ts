import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { newQuestion, type FormDefinition } from "@workspace/lib/careers";
import { formPages } from "./steps.lib";

const section = (...questions: FormDefinition["sections"][number]["questions"]) => ({ id: randomUUID(), title: { ar: "", en: "" }, questions });

it("a page per section with something to ask, and one page without steps", () => {
  const sells = newQuestion("yes_no", randomUUID);
  const years = newQuestion("number", randomUUID, { showIf: { match: "all", rules: [{ questionId: sells.id, op: "equals", value: true }] } });
  const form = { steps: true, sections: [section(sells), section(years), section(newQuestion("short_text", randomUUID))] };
  expect(formPages(form, {})).toHaveLength(2);
  expect(formPages(form, { [sells.id]: { yes: true } })).toHaveLength(3);
  expect(formPages({ ...form, steps: false }, { [sells.id]: { yes: true } })).toHaveLength(1);
});
