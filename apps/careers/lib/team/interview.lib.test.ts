import { expect, it } from "vitest";
import { interviewState } from "./interview.lib";

it("says the one thing that matters now", () => {
  const at = { startsAt: "2027-01-05T12:00:00Z", status: "scheduled", reply: "change" } as const;
  const [before, after] = [Date.parse(at.startsAt) - 1, Date.parse(at.startsAt)];
  expect(interviewState(at, before)).toBe("change");
  expect(interviewState({ ...at, reply: null }, before)).toBe("waiting");
  expect(interviewState(at, after)).toBe("record");
  expect(interviewState({ ...at, status: "done" }, after)).toBe("done");
  expect(interviewState({ ...at, status: "cancelled" }, before)).toBe("cancelled");
});
