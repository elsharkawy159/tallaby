import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { newQuestion, standardQuestion } from "@workspace/lib/careers";
import { allColumns, nextSorts, shownColumns } from "./columns.lib";

const own = newQuestion("yes_no", randomUUID);
const all = allColumns([standardQuestion("expected_salary", randomUUID), own, newQuestion("info", randomUUID)]);

describe("columns", () => {
  it("offers the job's own questions, and headings never", () => {
    expect(all.slice(-2)).toEqual(["expected_salary", own.id]);
  });
  it("keeps the saved order and drops what is gone", () => {
    expect(shownColumns(JSON.stringify([own.id, "gone", "stage", "stage"]), all, true)).toEqual([own.id, "stage"]);
    expect(shownColumns("[]", all, true)).toEqual([]);
  });
  it("starts with the usual ones", () => {
    for (const saved of [null, "{", "7"]) expect(shownColumns(saved, all, true)).toEqual(["stage", "expected_salary", "matches", "score", "applied", "recruiter"]);
    expect(shownColumns(null, all, false)[0]).toBe("job");
  });
});

it("sorts up, down, then not at all, and inside another with Shift", () => {
  const up = nextSorts([], "name", false);
  expect(up).toEqual([{ by: "name", down: false }]);
  expect(nextSorts(up, "name", false)).toEqual([{ by: "name", down: true }]);
  expect(nextSorts([{ by: "name", down: true }], "name", false)).toEqual([]);
  expect(nextSorts(up, "score", true).map(({ by }) => by)).toEqual(["name", "score"]);
  expect(nextSorts(up, "score", false).map(({ by }) => by)).toEqual(["score"]);
});
