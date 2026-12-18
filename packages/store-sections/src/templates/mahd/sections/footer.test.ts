/**
 * Mahd's peg-rail footer on its own: the kit's limits, logical CSS, no script,
 * no motion settings, bilingual labels, the rail built from the theme's tokens
 * only, and the rail, the store's name and the base row drawn in both
 * languages.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../code/render-code.server";
import { composeSection, kitSections } from "../../kit/compose";
import { pegFooter } from "./footer";

const place = kitSections("t");
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const draw = (locale: "ar" | "en") => renderCodeHtml(place("footer", pegFooter()).componentTree![0]!.children[0]!, storeContext(locale, "full"));

describe("mahd peg-rail footer", () => {
  it("composes within the limits, with CSS the scoper accepts, logical properties only and no motion", () => {
    const file = composeSection(pegFooter());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("footer", pegFooter()).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(pegFooter().css)).toBe(false);
    expect(pegFooter().css).not.toContain(":has(");
    expect(pegFooter().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
    expect(file).not.toContain("motion_entrance");
  });

  it("labels every setting and block in Arabic and English", () => {
    const schema = pegFooter().schema as { name: { ar: string; en: string }; settings: { label: { ar: string; en: string } }[]; blocks: { name: { ar: string; en: string } }[] };
    expect(schema.name.ar && schema.name.en).toBeTruthy();
    for (const def of schema.settings) expect(def.label.ar && def.label.en).toBeTruthy();
    for (const block of schema.blocks) expect(block.name.ar && block.name.en).toBeTruthy();
  });

  it("builds its peg rail from the theme's tokens only", () => {
    const rail = pegFooter().css.match(/\.ft__rail \{[^}]*\}/)![0];
    expect(rail).toContain("var(--sf-sun");
    expect(rail).not.toMatch(/#[0-9a-f]{3,6}\b(?!\))/i);
  });

  it.each(["ar", "en"] as const)("draws the rail, the store's name and the base row in %s", (locale) => {
    const html = draw(locale);
    expect(html).toContain('class="ft ft--pegs"');
    expect(html).toContain('class="ft__rail" aria-hidden="true"');
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain("ft__brand");
    expect(html).toContain("ft__base");
    expect(html).not.toMatch(/<script/i);
  });
});
