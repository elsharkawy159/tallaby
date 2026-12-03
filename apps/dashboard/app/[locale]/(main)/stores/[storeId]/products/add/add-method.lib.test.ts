import { describe, expect, it } from "vitest";
import { resolveAddView } from "./add-method.lib";

describe("resolveAddView", () => {
  it("opens the form when no method is asked for, and for old or unknown ones", () => {
    for (const param of [null, "manual", "choose", "file", "<x>"]) expect(resolveAddView(param, true)).toBe("manual");
  });
  it("follows the param", () => {
    expect(resolveAddView("ai", true)).toBe("ai");
    expect(resolveAddView("url", false)).toBe("url");
  });
  it("never opens AI when AI is off", () => {
    expect(resolveAddView("ai", false)).toBe("manual");
  });
});
