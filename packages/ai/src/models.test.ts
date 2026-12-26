import { describe, expect, it } from "vitest"
import { modelCallSettings } from "./call-settings"
import { choiceFromSwitches, switchesForChoice, AI_CHOICES } from "./choice"
import { CLAUDE_HAIKU, CLAUDE_SONNET, FALLBACK_MODELS, FAST_MODEL, modelChainForTier, modelIdForTier, smartTierAvailable } from "./models"

const GEMINI = [FAST_MODEL, ...FALLBACK_MODELS]
const KEY = { ANTHROPIC_API_KEY: "test" }

describe("modelChainForTier", () => {
  it("is Gemini only without the Claude key, whatever was chosen", () => {
    for (const choice of AI_CHOICES) expect(modelChainForTier("fast", {}, choice)).toEqual(GEMINI)
  })

  it("puts the chosen Claude model first and keeps all of Gemini behind it", () => {
    expect(modelChainForTier("fast", KEY, "claude_haiku")).toEqual([CLAUDE_HAIKU, ...GEMINI])
    expect(modelChainForTier("fast", KEY, "claude_sonnet")).toEqual([CLAUDE_SONNET, ...GEMINI])
  })

  it("ends the Gemini chain with Haiku, unless the fallbacks are set by hand", () => {
    expect(modelChainForTier("fast", KEY)).toEqual([...GEMINI, CLAUDE_HAIKU])
    expect(modelChainForTier("fast", { ...KEY, AI_MODEL_FALLBACKS: "" })).toEqual([FAST_MODEL])
  })

  it("keeps the smart tier to its one model", () => {
    expect(modelChainForTier("smart", { ...KEY, AI_MODEL_SMART: "gemini-3.6-flash" }, "claude_sonnet")).toEqual(["gemini-3.6-flash"])
  })
})

describe("the choice as switches", () => {
  it("round-trips every choice, and reads no rows as Gemini", () => {
    for (const choice of AI_CHOICES) expect(choiceFromSwitches(switchesForChoice(choice))).toBe(choice)
    expect(choiceFromSwitches([])).toBe("gemini")
    expect(choiceFromSwitches([{ key: "ai_claude_sonnet", enabled: true }])).toBe("gemini")
  })
})

describe("modelCallSettings", () => {
  const call = { temperature: 0.4, maxOutputTokens: 1000 }

  it("turns thinking off on Haiku for minimal, and sends Claude no temperature", () => {
    expect(modelCallSettings(CLAUDE_HAIKU, { ...call, thinkingLevel: "minimal" })).toEqual({
      maxOutputTokens: 1000,
      providerOptions: { anthropic: { structuredOutputMode: "outputFormat", thinking: { type: "disabled" } } },
    })
  })

  it("asks Sonnet for low effort, with room for the thinking it can't turn off", () => {
    expect(modelCallSettings(CLAUDE_SONNET, { ...call, thinkingLevel: "minimal" })).toEqual({
      maxOutputTokens: 2500,
      providerOptions: { anthropic: { structuredOutputMode: "outputFormat", thinking: { type: "adaptive" }, effort: "low" } },
    })
  })

  it("keeps Gemini's settings", () => {
    expect(modelCallSettings(FAST_MODEL, { ...call, thinkingLevel: "minimal", mediaResolution: "low" })).toEqual({
      ...call,
      providerOptions: { google: { thinkingConfig: { thinkingLevel: "minimal" }, mediaResolution: "MEDIA_RESOLUTION_LOW" } },
    })
  })
})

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
