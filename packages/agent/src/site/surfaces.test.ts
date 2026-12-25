import { AI_CREDIT_COSTS } from "@workspace/lib/billing/credit-costs";
import { describe, expect, it } from "vitest";
import { createReplyDeltas } from "./events";
import { defineSurface, SITE_SURFACES } from "./surfaces";

describe("createReplyDeltas", () => {
  it("returns only the growth, and nothing for a non-extension", () => {
    const next = createReplyDeltas();
    expect(next("Ti")).toBe("Ti");
    expect(next("Title")).toBe("tle");
    expect(next("To")).toBe("");
    expect(next(undefined)).toBe("");
    expect(next("Title")).toBe("");
    expect(next("Title!")).toBe("!");
  });
});

it("a streamed reply never shows the greeting it opens with", () => {
  const next = createReplyDeltas();
  expect(["أهلاً", "أهلاً بك!", "أهلاً بك! تم", "أهلاً بك! تم التغيير."].map(next).join("")).toBe("تم التغيير.");
});

describe("SITE_SURFACES", () => {
  const surfaces = Object.values(SITE_SURFACES);
  it("uses known credit features, valid env names and unique ids", () => {
    for (const s of surfaces) {
      expect(Object.keys(AI_CREDIT_COSTS)).toContain(s.feature);
      expect(s.dailyLimitEnv).toMatch(/^AI_[A-Z_]+_DAILY_LIMIT$/);
      expect(SITE_SURFACES[s.id]).toBe(s);
    }
    expect(new Set(surfaces.map((s) => s.id)).size).toBe(surfaces.length);
    expect(new Set(surfaces.map((s) => s.feature)).size).toBe(surfaces.length);
  });
  it("freezes and restricts the code editor", () => {
    expect(Object.isFrozen(SITE_SURFACES.code_editor)).toBe(true);
    expect(SITE_SURFACES.code_editor.allowedOps).toEqual(["update_code_section", "patch_code_section"]);
  });
  it("defineSurface throws on a bad env name", () => {
    expect(() => defineSurface({ id: "chat", feature: "edit_with_ai", dailyLimitEnv: "NOPE", streams: true })).toThrow();
  });
});
