/**
 * Liwan's lattice footer on its own: the kit's limits, logical CSS, no
 * script, no motion settings, bilingual labels, and the store's name and
 * tools drawn in both languages.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { composeSection, kitSections } from "../../kit/index";
import { latticeFooter } from "./footer";

const place = kitSections("t");
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const draw = (locale: "ar" | "en", settings: Record<string, unknown> = {}) =>
  renderCodeHtml(place("footer", latticeFooter(), settings).componentTree![0]!.children[0]!, storeContext(locale, "full"));

describe("liwan lattice footer", () => {
  it("composes within the limits, with CSS the scoper accepts, logical properties only and no motion", () => {
    const file = composeSection(latticeFooter());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("footer", latticeFooter()).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(latticeFooter().css)).toBe(false);
    expect(latticeFooter().css).not.toContain(":has(");
    expect(latticeFooter().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
    expect(file).not.toContain("motion_entrance");
  });

  it("labels every setting and block in Arabic and English", () => {
    const schema = latticeFooter().schema as { name: { ar: string; en: string }; settings: { label: { ar: string; en: string } }[]; blocks: { name: { ar: string; en: string } }[] };
    expect(schema.name.ar && schema.name.en).toBeTruthy();
    for (const def of schema.settings) expect(def.label.ar && def.label.en).toBeTruthy();
    for (const block of schema.blocks) expect(block.name.ar && block.name.en).toBeTruthy();
  });

  it.each(["ar", "en"] as const)("draws the lattice band, the store's name, the columns and the base row in %s", (locale) => {
    const html = draw(locale);
    expect(html).toContain('class="ft ft--lattice"');
    expect(html).toContain('class="ft__lattice" aria-hidden="true"');
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain("ft__cols");
    expect(html).toContain("ft__base");
    expect(html).not.toMatch(/<script/i);
  });

  it("drops the columns when neither the pages nor the contact details show", () => {
    expect(draw("en", { show_pages: false, show_contact: false })).not.toContain("ft__cols");
  });
});
