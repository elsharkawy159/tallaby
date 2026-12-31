import { describe, expect, it } from "vitest";
import { chatSettingsSchema, DEFAULT_CHAT_SETTINGS, parseChatSettings } from "./settings.dto";

describe("parseChatSettings", () => {
  it("gives defaults for an empty, broken or missing row", () => {
    for (const row of [{}, null, undefined, "x", [], { tone: "rude", color: "red", use: 3 }]) expect(parseChatSettings(row)).toEqual(DEFAULT_CHAT_SETTINGS);
  });

  it("keeps the good fields beside a bad one, and fills a new switch in an old group", () => {
    const parsed = parseChatSettings({ name: "نور", dailyCap: -4, use: { returns: false }, extra: 1 });
    expect(parsed).toMatchObject({ name: "نور", dailyCap: null, use: { returns: false, delivery: true } });
    expect(parsed).not.toHaveProperty("extra");
  });

  it("takes its own defaults, and refuses CSS in the colour or limits out of range", () => {
    expect(chatSettingsSchema.parse(DEFAULT_CHAT_SETTINGS)).toEqual(DEFAULT_CHAT_SETTINGS);
    for (const bad of [{ color: "#fff;}body{display:none" }, { color: "red" }, { perVisitorDaily: 5 }, { perVisitorDaily: 500 }, { dailyCap: 0 }, { name: "x".repeat(41) }])
      expect(chatSettingsSchema.safeParse({ ...DEFAULT_CHAT_SETTINGS, ...bad }).success, JSON.stringify(bad)).toBe(false);
  });
});
