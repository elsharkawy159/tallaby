import { describe, expect, it } from "vitest";
import { othersText, previewLines, rewardBothTexts, termsText, wholeNumber } from "./terms.lib";

describe("a partner's terms in Admin", () => {
  it("reads only whole numbers in range", () => {
    expect(["1", "25", " 100 "].map((text) => wholeNumber(text, 100))).toEqual([1, 25, 100]);
    for (const text of ["", "0", "101", "12.5", "-5", "1e2", "20%", "٢٠"]) expect(wholeNumber(text, 100), text).toBeNull();
  });

  it("says the terms in words", () => {
    expect(termsText({ percent: 25, months: 24 })).toBe("25% of each payment, for 24 months from the merchant's sign-up.");
    expect(termsText({ percent: 5, months: 1 })).toContain("for 1 month from");
  });

  it("says what a change does to the current merchants", () => {
    expect(previewLines("new", { touched: 0, stops: 0, starts: 0 })).toEqual(["Only merchants who sign up from now on. No current merchant changes."]);
    expect(previewLines("all", { touched: 0, stops: 0, starts: 0 })).toEqual(["No current merchant changes."]);
    expect(previewLines("all", { touched: 1, stops: 1, starts: 0 })).toEqual([
      "Changes 1 current merchant, for what they pay from now on.",
      "1 merchant stops earning them commission, because the new time is already over.",
    ]);
    expect(previewLines("all", { touched: 7, stops: 0, starts: 3 })[1]).toBe("3 merchants start earning them commission again.");
    expect(rewardBothTexts(1)).toMatchObject({ label: "Reward both for this merchant", why: expect.stringContaining("from 1 merchant that also counts for an employee.") });
    expect(rewardBothTexts(12)).toMatchObject({ label: "Reward both for these 12 merchants", why: expect.stringContaining("from 12 merchants that also count for an employee.") });
  });

  it("says how many current merchants earn under other terms", () => {
    expect([othersText(1), othersText(1200)]).toEqual(["1 current merchant still earns under other terms", "1,200 current merchants still earn under other terms"]);
  });
});
