import { describe, expect, it } from "vitest";
import { appStartKind, appStartSteps } from "./app-start.lib";

const free = { model: "free" } as const;
const on = { available: true, requestable: false };

describe("appStartKind", () => {
  it("names each kind of app", () => {
    expect(appStartKind({ installMode: "builtin", pricing: free }, on)).toBe("builtin");
    expect(appStartKind({ installMode: "toggle", pricing: free }, on)).toBe("install");
    expect(appStartKind({ installMode: "toggle", pricing: { model: "monthly", usdCents: 100, piastres: 5000 } }, on)).toBe("installPaid");
    expect(appStartKind({ installMode: "toggle", pricing: { model: "usage", usdCents: 12, piastres: 600, unit: "message" } }, on)).toBe("installUsage");
    expect(appStartKind({ installMode: "toggle", pricing: free, orderStatusPiastres: 400 }, { ...on, installed: true })).toBe("builtin");
    expect(appStartKind({ installMode: "toggle", pricing: free, orderStatusPiastres: 400 }, { ...on, installed: false })).toBe("install");
    expect(appStartKind({ installMode: "connect", pricing: free }, on)).toBe("connect");
    expect(appStartKind({ installMode: "request", pricing: free }, { available: false, requestable: true })).toBe("request");
    expect(appStartKind({ installMode: "toggle", pricing: free }, { available: false, requestable: false })).toBe("soon");
  });
});

describe("appStartSteps", () => {
  it("drops the settings step only for a built-in app with nothing to set", () => {
    expect(appStartSteps("builtin", false)).toEqual(["included", "thisStore"]);
    expect(appStartSteps("builtin", true)).toEqual(["included", "settings", "thisStore"]);
    expect(appStartSteps("install", false)).toEqual(["press", "settings", "remove"]);
  });
});
