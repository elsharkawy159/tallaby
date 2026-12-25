import { describe, expect, it } from "vitest";
import { lastOrderText, lastSignInText } from "./seller-facts.lib";

const now = Date.parse("2026-12-25T12:00:00Z");

describe("seller facts", () => {
  it("tells a failed read from something that never happened", () => {
    expect(lastSignInText({ state: "unknown" })).toBe("Unknown");
    expect(lastSignInText({ state: "never" })).toBe("Never");
    expect(lastOrderText({ state: "unknown" })).toBe("Unknown");
    expect(lastOrderText({ state: "none" })).toBe("None yet");
  });

  it("says how long ago", () => {
    expect(lastSignInText({ state: "known", at: "2026-12-25T09:00:00Z" }, now)).toBe("3 hours ago");
    expect(lastOrderText({ state: "known", id: "1", orderNumber: "A1", at: "2026-12-23T12:00:00Z" }, now)).toBe("2 days ago");
  });
});
