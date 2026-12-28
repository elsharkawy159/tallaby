import { describe, expect, it } from "vitest";
import { isBottomSheetRect, pullIntent, pullShouldClose } from "@workspace/ui/lib/sheet-swipe";

describe("pullShouldClose", () => {
  it("closes past 30% of a short sheet, or 160px of a tall one", () => {
    expect(pullShouldClose(95, 300, 0)).toBe(true);
    expect(pullShouldClose(80, 300, 0)).toBe(false);
    expect(pullShouldClose(165, 740, 0)).toBe(true);
    expect(pullShouldClose(150, 740, 0)).toBe(false);
  });

  it("closes on a quick flick that has moved a little", () => {
    expect(pullShouldClose(40, 740, 0.6)).toBe(true);
    expect(pullShouldClose(10, 740, 2)).toBe(false);
  });

  it("never closes without a pull down", () => {
    expect(pullShouldClose(0, 740, 1)).toBe(false);
  });
});

describe("pullIntent", () => {
  it("waits for a few px, then takes only a mostly downward move", () => {
    expect(pullIntent(2, 4)).toBe("wait");
    expect(pullIntent(3, 20)).toBe("pull");
    expect(pullIntent(3, -20)).toBe("other");
    expect(pullIntent(20, 18)).toBe("other");
  });
});

describe("isBottomSheetRect", () => {
  const phone = { width: 390, height: 844 };
  it("is a sheet on the bottom edge, not a centred dialog or a full-height side sheet", () => {
    expect(isBottomSheetRect({ top: 300, bottom: 844, width: 390 }, phone)).toBe(true);
    expect(isBottomSheetRect({ top: 200, bottom: 640, width: 358 }, phone)).toBe(false);
    expect(isBottomSheetRect({ top: 0, bottom: 844, width: 390 }, phone)).toBe(false);
  });
});
