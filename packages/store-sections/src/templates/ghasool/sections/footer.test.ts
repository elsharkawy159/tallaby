/**
 * Ghasool's stamp footer on its own: the kit limits, logical CSS, no script,
 * bilingual labels, the store's name pressed into the bar, and the about line
 * falling back to the store description.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { composeSection, kitSections } from "../../kit/compose";
import { stampFooter } from "./footer";

const place = kitSections("t");
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing/;
const draw = (locale: "ar" | "en", settings: Record<string, unknown> = {}) => {
  const instance = place("footer", stampFooter(), settings);
  return renderCodeHtml(instance.componentTree![0]!.children[0]!, storeContext(locale, "bare"));
};

describe("ghasool stamp footer", () => {
  it("composes within the kit's limits, with CSS the scoper accepts and logical properties only", () => {
    expect(Buffer.byteLength(composeSection(stampFooter()))).toBeLessThan(64 * 1024);
    expect(drawCode(place("footer", stampFooter()).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(stampFooter().css).not.toMatch(LOGICAL);
    expect(stampFooter().css).not.toContain(":has(");
    expect(stampFooter().markup).not.toMatch(/<script|\son[a-z]+=/i);
  });

  it("labels every setting and block in Arabic and English", () => {
    const schema = stampFooter().schema as { name: { ar: string; en: string }; settings: { label: { ar: string; en: string } }[]; blocks: { name: { ar: string; en: string } }[] };
    const both = { ar: expect.stringMatching(/\S/), en: expect.stringMatching(/\S/) };
    expect(schema.name).toMatchObject(both);
    for (const def of schema.settings) expect(def.label).toMatchObject(both);
    for (const block of schema.blocks) expect(block.name).toMatchObject(both);
  });

  it.each(["ar", "en"] as const)("presses the store's name into the bar and writes the about line in %s", (locale) => {
    const html = draw(locale, { about: { ar: "صابون وزيوت.", en: "Soap and oils." } });
    expect(html).toContain('class="ft ft--bar"');
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toMatch(/class="ft__stamp"><a class="ft__brand"/);
    expect(html).toContain(locale === "ar" ? "صابون وزيوت." : "Soap and oils.");
    expect(html).not.toMatch(/<script/i);
  });
});
