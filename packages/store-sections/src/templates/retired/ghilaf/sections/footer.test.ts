/**
 * Ghilaf's sticker footer on its own: the kit's limits, logical CSS, no
 * script, no motion settings, bilingual labels, the die-cut row hidden from
 * screen readers, and the store's name and tools drawn in both languages.
 */
import { describe, expect, it } from "vitest";
import { drawCode, storeContext } from "../../../../code/from-tree/store.test-lib";
import { renderCodeHtml } from "../../../../code/render-code.server";
import { composeSection, kitSections } from "../../../kit/index";
import { STICKER_SHAPES, stickerFooter } from "./footer";

const place = kitSections("t");
const LOGICAL = /(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|text-transform|letter-spacing|(?<![\w-])width:|(?<![\w-])height:/;
const draw = (locale: "ar" | "en") => renderCodeHtml(place("footer", stickerFooter()).componentTree![0]!.children[0]!, storeContext(locale, "full"));
const COUNT = (html: string, needle: string) => html.split(needle).length - 1;

describe("ghilaf sticker footer", () => {
  it("composes within the limits, with CSS the scoper accepts, logical properties only and no motion", () => {
    const file = composeSection(stickerFooter());
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(drawCode(place("footer", stickerFooter()).componentTree![0]!.children[0]!.props as never, storeContext("en", "bare")).cssIssues).toEqual([]);
    expect(LOGICAL.test(stickerFooter().css)).toBe(false);
    expect(stickerFooter().css).not.toContain(":has(");
    expect(stickerFooter().markup).not.toMatch(/<script|\son[a-z]+=|javascript:/i);
    expect(file).not.toContain("motion_entrance");
  });

  it("labels every setting and block in Arabic and English", () => {
    const schema = stickerFooter().schema as { name: { ar: string; en: string }; settings: { label: { ar: string; en: string } }[]; blocks: { name: { ar: string; en: string } }[] };
    expect(schema.name.ar && schema.name.en).toBeTruthy();
    for (const def of schema.settings) expect(def.label.ar && def.label.en).toBeTruthy();
    for (const block of schema.blocks) expect(block.name.ar && block.name.en).toBeTruthy();
  });

  it.each(["ar", "en"] as const)("draws the sticker row, the store's name on its label and the base row in %s", (locale) => {
    const html = draw(locale);
    expect(html).toContain('class="ft ft--sticker"');
    expect(html).toContain('class="ft__sheet" aria-hidden="true"');
    expect(COUNT(html, 'class="ft__cut ')).toBe(STICKER_SHAPES.length);
    expect(html).toContain('class="ft__label"');
    expect(html).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
    expect(html).toContain("ft__base");
    expect(html).not.toMatch(/<script/i);
  });
});
