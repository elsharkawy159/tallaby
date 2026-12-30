import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { formProblems, isWholeScorecard } from "@workspace/lib/careers";
import { READY_KEYS, readyQuestion, readyScorecard, SCORECARD_KEYS } from "./library.lib";

it("every ready-made question can go live as it is", () => {
  expect(formProblems({ steps: false, sections: [{ id: randomUUID(), title: { ar: "", en: "" }, questions: READY_KEYS.map((key) => readyQuestion(key, randomUUID)) }] })).toEqual([]);
});

it("every ready-made scorecard makes 100%", () => {
  for (const key of SCORECARD_KEYS) expect(isWholeScorecard(readyScorecard(key, "ar", randomUUID))).toBe(true);
});
