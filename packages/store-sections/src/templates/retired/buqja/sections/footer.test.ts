/**
 * Buqja's ribbon footer on its own: the kit's limits, logical CSS, no script,
 * no motion settings, bilingual labels, and the ribbon, the store's name and
 * the base row drawn in both languages.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../../code/render-code.server";
import { composeSection, kitSections } from "../../../kit/index";
import { ribbonFooter } from "./footer";

const place = kitSections("t");
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const draw = (locale: "ar" | "en") => renderCodeHtml(place("footer", ribbonFooter()).componentTree![0]!.children[0]!, storeContext(locale, "full"));

describe("buqja ribbon footer", () => {
  it("composes within the limits, with CSS the scoper accepts, logical properties only and no motion", () => {
    const file = composeSection(ribbonFooter());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("footer", ribbonFooter()).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(ribbonFooter().css)).toBe(false);
    expect(ribbonFooter().css).not.toContain(":has(");
    expect(ribbonFooter().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
    expect(file).not.toContain("motion_entrance");
  });

  it("labels every setting and block in Arabic and English", () => {
    const schema = ribbonFooter().schema as { name: { ar: string; en: string }; settings: { label: { ar: string; en: string } }[]; blocks: { name: { ar: string; en: string } }[] };
    expect(schema.name.ar && schema.name.en).toBeTruthy();
    for (const def of schema.settings) expect(def.label.ar && def.label.en).toBeTruthy();
    for (const block of schema.blocks) expect(block.name.ar && block.name.en).toBeTruthy();
  });

  it.each(["ar", "en"] as const)("draws the ribbon, the store's name, the columns and the base row in %s", (locale) => {
    const html = draw(locale);
    expect(html).toContain('class="ft ft--ribbon"');
    expect(html).toContain('class="ft__ribbon" aria-hidden="true"');
    expect(html).toContain('class="ft__bow"');
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain("ft__cols");
    expect(html).toContain("ft__base");
    expect(html).not.toMatch(/<script/i);
  });
});
