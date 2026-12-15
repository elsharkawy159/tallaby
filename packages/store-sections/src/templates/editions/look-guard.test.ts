/**
 * Regression guard for edition-ready looks (ROADMAP F-90, plan §4.3): a look
 * converted to `editionTemplate` must build, with its default content, the
 * SAME template as before the conversion, byte for byte. Each look's output
 * was captured into `__fixtures__/<key>.v<version>.json` BEFORE its file was
 * touched (`look-output.test-utils.ts` says what is in it).
 *
 * Every edition-ready look is guarded: one without a fixture fails here.
 * Converting a look (README.md): capture first, with the look still
 * unconverted:
 *   LOOK_FIXTURE=<key> npx vitest run src/templates/editions/look-guard.test.ts
 * Capture never overwrites. A deliberate redesign bumps the look's version,
 * which asks for a new capture (delete the old file in the same change).
 *
 * Liquid themes (`defineTheme`, kit/README.md) are edition-ready too, but
 * they are not guarded: the guard holds a converted TREE look to the output it
 * had before its conversion, and a Liquid theme was never a tree look, so it
 * has no "before" (lead's ruling, plan task 7). `testLiquidTemplate` and the
 * theme's own test check it instead. Never capture a fixture for one.
 */
import { describe, expect, it } from "vitest";
import { getCodeTemplate } from "../catalog";
import { FIXTURE_THEME } from "../kit/__fixtures__/theme.fixture";
import { editionReadyLooks } from "./index";
import { builtOutput, captureFixture, firstDifference, fixturePath, guardedLooks, readFixture } from "./look-output.test-utils";

/** Every look built with `editionTemplate` (no Liquid theme), and the one being captured. */
const GUARDED: readonly string[] = [...new Set([...guardedLooks(editionReadyLooks().map((key) => getCodeTemplate(key)!)), ...(process.env.LOOK_FIXTURE ? [process.env.LOOK_FIXTURE] : [])])];

describe("which looks are guarded", () => {
  it("guards the converted tree looks and never asks a Liquid theme for a fixture", () => {
    // Any converted tree look still guarded (the first, whichever is left as the batches turn looks into Liquid themes);
    // `fashion-luxe` is a Liquid theme since plan task 8 (its tree fixture is gone). Since the food batch (F-146h,
    // 2026-12-15) every edition-ready look is a Liquid theme, so none may be left: then none of them is guarded.
    const key = GUARDED.find((k) => k !== process.env.LOOK_FIXTURE);
    const tree = key ? [getCodeTemplate(key)!] : [];
    expect(guardedLooks([...tree, FIXTURE_THEME, getCodeTemplate("fashion-luxe")!])).toEqual(tree.map((t) => t.key));
    if (!key) expect(guardedLooks(editionReadyLooks().map((k) => getCodeTemplate(k)!))).toEqual([]);
    expect(readFixture(FIXTURE_THEME)).toBeNull();
  });
});

describe("edition-ready looks build exactly what they built before their conversion", () => {
  // No tree look is left to guard once every edition-ready look is a Liquid theme (`it.each` of nothing is an error).
  if (GUARDED.length === 0) it("has no converted tree look left to guard", () => expect(GUARDED).toEqual([]));
  it.each(GUARDED)("%s", (key) => {
    const template = getCodeTemplate(key)!;
    expect(template, `${key} is not a code template`).toBeDefined();
    if (process.env.LOOK_FIXTURE === key) captureFixture(template);
    const expected = readFixture(template);
    expect(expected, `no fixture at ${fixturePath(template)}: capture it from the unconverted look (see the top of this file)`).not.toBeNull();
    const actual = builtOutput(template);
    if (actual !== expected) {
      // Name the first difference: two 130 KB strings side by side help nobody.
      expect.fail(`${key} no longer builds its captured output. First difference: ${firstDifference(JSON.parse(expected!), JSON.parse(actual))}`);
    }
    expect(actual).toBe(expected);
  });
});
