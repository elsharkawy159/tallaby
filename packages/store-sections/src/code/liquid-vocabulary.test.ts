import { describe, expect, it } from "vitest";
import { liquidEngine } from "./liquid.server";
import { ALLOWED_TAGS, BLOCK_END_TAGS, CODE_FILTER_NAMES, LIQUID_FILTER_NAMES } from "./liquid-vocabulary";

describe("the Liquid vocabulary", () => {
  it("lists exactly the filters the engine has", () => {
    expect([...LIQUID_FILTER_NAMES].sort()).toEqual(Object.keys(liquidEngine.filters).sort());
    for (const name of CODE_FILTER_NAMES) expect(LIQUID_FILTER_NAMES).toContain(name);
  });

  it("gives every block tag the end tag the engine wants, and no other tag one", () => {
    const open: Record<string, string> = { if: "if x", unless: "unless x", case: "case x", for: "for i in x", capture: "capture y", comment: "comment", raw: "raw" };
    for (const tag of ALLOWED_TAGS) {
      const end = BLOCK_END_TAGS[tag];
      if (!end) continue;
      expect(() => liquidEngine.parse(`{% ${open[tag]} %}{% ${end} %}`)).not.toThrow();
      expect(() => liquidEngine.parse(`{% ${open[tag]} %}`)).toThrow();
    }
    expect(Object.keys(BLOCK_END_TAGS).sort()).toEqual(Object.keys(open).sort());
  });
});
