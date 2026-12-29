import { describe, expect, it } from "vitest";
import { pickSide, readSide, sideOfPage } from "./side.lib";

const [neither, work, hire, both] = [
  { work: false, hire: false },
  { work: true, hire: false },
  { work: false, hire: true },
  { work: true, hire: true },
];

describe("sides", () => {
  it("shows the picked side only when the person has it", () => {
    expect(pickSide(both, "hire")).toBe("hire");
    expect(pickSide(both, "work")).toBe("work");
    expect(pickSide(both, null)).toBe("work");
    expect(pickSide(work, "hire")).toBe("work");
    expect(pickSide(hire, "work")).toBe("hire");
    expect(pickSide(neither, "work")).toBeNull();
  });

  it("drops an unknown value", () => {
    expect([readSide("work"), readSide("hire"), readSide("admin"), readSide(undefined)]).toEqual(["work", "hire", null, null]);
  });

  it("a page of one side shows that side", () => {
    expect(sideOfPage("/dashboard/services/new", both, "hire")).toBe("work");
    expect(sideOfPage("/dashboard/saved", both, "work")).toBe("hire");
    expect(sideOfPage("/dashboard/jobs/new", both, "work")).toBe("hire");
    expect(sideOfPage("/dashboard/proposals", both, "hire")).toBe("work");
    expect(sideOfPage("/dashboard/saved", work, "work")).toBe("work");
    expect(sideOfPage("/dashboard", both, "hire")).toBe("hire");
    expect(sideOfPage("/dashboard/settings", both, "work")).toBe("work");
  });
});
