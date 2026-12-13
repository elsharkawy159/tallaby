import { describe, expect, it, vi } from "vitest";
import { chargeSiteTurn, escalatedRunOptions, escalationOffer, shouldEscalate } from "./escalation";

const SMART = { AI_MODEL_SMART: "gemini-3.6-flash" };
const failed = { applied: [], rejected: [{ code: "invalid_code" }] };

describe("escalationOffer", () => {
  it("offers 12 points after a failed code turn with the smart tier set up", () => {
    expect(escalationOffer(failed, { allowCode: true, escalated: false }, SMART)).toEqual({ points: 12 });
  });

  it("offers nothing when AI_MODEL_SMART is unset or unpriced", () => {
    expect(escalationOffer(failed, { allowCode: true, escalated: false }, {})).toBeUndefined();
    expect(escalationOffer(failed, { allowCode: true, escalated: false }, { AI_MODEL_SMART: "unknown-model" })).toBeUndefined();
  });

  it("offers nothing when an op applied, no refusal was invalid_code, code is off or the turn was already escalated", () => {
    expect(escalationOffer({ applied: [{}], rejected: [{ code: "invalid_code" }] }, { allowCode: true, escalated: false }, SMART)).toBeUndefined();
    expect(escalationOffer({ applied: [], rejected: [{ code: "patch_no_match" }] }, { allowCode: true, escalated: false }, SMART)).toBeUndefined();
    expect(escalationOffer({ applied: [], rejected: [] }, { allowCode: true, escalated: false }, SMART)).toBeUndefined();
    expect(escalationOffer(failed, { allowCode: false, escalated: false }, SMART)).toBeUndefined();
    expect(escalationOffer(failed, { allowCode: true, escalated: true }, SMART)).toBeUndefined();
  });
});

describe("shouldEscalate", () => {
  it("is true only for an explicit request, with code allowed and the smart tier set up", () => {
    expect(shouldEscalate(true, true, SMART)).toBe(true);
    expect(shouldEscalate(undefined, true, SMART)).toBe(false);
    expect(shouldEscalate(false, true, SMART)).toBe(false);
    expect(shouldEscalate(true, false, SMART)).toBe(false);
    expect(shouldEscalate(true, true, {})).toBe(false);
  });
});

describe("chargeSiteTurn and escalatedRunOptions", () => {
  it("charges site_edit_smart at 12 on an escalated turn, else the surface price", async () => {
    const charge = vi.fn(async () => ({ ok: true as const }));
    await chargeSiteTurn({ charge }, true);
    expect(charge).toHaveBeenLastCalledWith(12, "site_edit_smart");
    await chargeSiteTurn({ charge }, false);
    expect(charge).toHaveBeenLastCalledWith();
  });

  it("runs the smart tier with 6,000 output tokens only when escalated", () => {
    expect(escalatedRunOptions(true)).toEqual({ tier: "smart", maxOutputTokens: 6000 });
    expect(escalatedRunOptions(false)).toEqual({});
  });
});
