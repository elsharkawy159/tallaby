import { describe, expect, it } from "vitest"
import { FAST_MODEL, modelIdForTier, smartTierAvailable } from "./models"

describe("smartTierAvailable", () => {
  it("is false when AI_MODEL_SMART is unset or blank", () => {
    expect(smartTierAvailable({})).toBe(false)
    expect(smartTierAvailable({ AI_MODEL_SMART: "  " })).toBe(false)
  })

  it("is false for a model with no known price", () => {
    expect(smartTierAvailable({ AI_MODEL_SMART: "some-unpriced-model" })).toBe(false)
  })

  it("is false when the smart model is the fast model", () => {
    expect(smartTierAvailable({ AI_MODEL_SMART: FAST_MODEL })).toBe(false)
  })

  it("is true for a priced model that differs from the fast one", () => {
    expect(smartTierAvailable({ AI_MODEL_SMART: " gemini-3.6-flash " })).toBe(true)
    expect(modelIdForTier("smart", { AI_MODEL_SMART: "gemini-3.6-flash" })).toBe("gemini-3.6-flash")
  })
})
