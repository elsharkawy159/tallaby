import { describe, expect, it } from "vitest";
import { isSouqOrderMetadata, SOUQ_UTM_SOURCE } from "./souq-attribution.lib";

describe("isSouqOrderMetadata", () => {
  it("is true only for utm.source = tallaby_souq", () => {
    expect(isSouqOrderMetadata({ utm: { source: SOUQ_UTM_SOURCE, medium: "marketplace" } })).toBe(true);
    expect(isSouqOrderMetadata({ utm: { source: " Tallaby_Souq " } })).toBe(true);
    expect(isSouqOrderMetadata({ utm: { source: "facebook" } })).toBe(false);
    expect(isSouqOrderMetadata({ ref: "souq" })).toBe(false);
    expect(isSouqOrderMetadata({ utm: "tallaby_souq" })).toBe(false);
    expect(isSouqOrderMetadata({ utm: [SOUQ_UTM_SOURCE] })).toBe(false);
    expect(isSouqOrderMetadata(null)).toBe(false);
    expect(isSouqOrderMetadata(undefined)).toBe(false);
    expect(isSouqOrderMetadata("tallaby_souq")).toBe(false);
  });
});
