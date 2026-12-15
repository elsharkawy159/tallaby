/**
 * The popup kit section of the Liquid library (F-146f): every `select` option
 * draws its class or its contract value in both directions, an empty section
 * draws nothing, the offer and code hide while empty, the WhatsApp chat needs
 * the store's own WhatsApp, and nothing runs a script.
 */
import { describe, expect, it } from "vitest";
import { MAX_CODE_CSS_BYTES } from "../../../code/code-node";
import { drawCode, storeContext } from "../../../code/from-tree/store.test-lib";
import { splitSectionFile } from "../../../code/section-file";
import { composeSection, kitSections, popup } from "../index";
import { POPUP_ENTRIES } from "../library/entries/popups";

const place = kitSections("t");

function draw(locale: "ar" | "en", settings: Record<string, unknown> = {}, empty = false, store: "full" | "bare" = "bare") {
  const node = place("x", popup(), settings).componentTree![0]!.children[0]!;
  return drawCode(node.props as never, storeContext(locale, store), empty);
}

const optionsOf = (id: string): string[] => {
  const def = (popup().schema.settings as { id?: string; type: string; options?: { value: string }[] }[]).find((d) => d.id === id)!;
  expect(def.type, id).toBe("select");
  return def.options!.map((o) => o.value);
};

const FULL = { eyebrow: "Hi", heading: "Welcome", line: "A line.", button: "Shop", link: "/products", image: "https://cdn.example.com/a.jpg", image_alt: "A photo", prize: "A gift", code: "HELLO", dismiss: "No thanks", message: "Hi" };

const SELECTS: [string, (v: string) => string][] = [
  ["layout", (v) => `pu--${v}`],
  ["tone", (v) => `pu--tone-${v}`],
  ["image_side", (v) => `pu--img-${v}`],
  ["place", (v) => `data-tl-popup-place="${v}"`],
  ["trigger", (v) => `data-tl-popup="${v}"`],
  ["once", (v) => `data-tl-popup-once="${v}"`],
  ["action", () => 'class="button pu__btn"'],
];

describe.each(SELECTS)("popup %s", (id, expected) => {
  it.each(["ar", "en"] as const)("draws every option in %s", (locale) => {
    for (const value of optionsOf(id)) {
      const { html, cssIssues } = draw(locale, { ...FULL, [id]: value }, false, "full");
      expect(html, `${id}=${value}`).toContain(expected(value));
      expect(html, `${id}=${value}`).toContain(`dir="${locale === "ar" ? "rtl" : "ltr"}"`);
      expect(cssIssues, `${id}=${value}`).toEqual([]);
      expect(html).not.toMatch(/<script/i);
      expect(html).not.toMatch(/<img[^>]*src=""/);
      expect(html).not.toMatch(/<a [^>]*href=""/);
      expect(html).not.toMatch(/<h2[^>]*>\s*<\/h2>/);
    }
  });
});

const cleared = Object.fromEntries(
  (popup().schema.settings as { id?: string; type: string }[]).filter((d) => d.id && ["text", "url", "image_picker", "form"].includes(d.type)).map((d) => [d.id!, ""]),
);

describe("popup", () => {
  it("composes within the limits", () => {
    // The section's own code: the shared style settings (section-style.ts) are capped once in section-style.test.ts.
    const file = composeSection(popup(), { sectionStyle: false });
    expect(Buffer.byteLength(file, "utf8") / 1024).toBeLessThan(40);
    expect(Buffer.byteLength(splitSectionFile(file).css, "utf8")).toBeLessThan(MAX_CODE_CSS_BYTES * 0.75);
  });

  it.each(["ar", "en"] as const)("draws nothing with every setting cleared and an empty store, in %s", (locale) => {
    for (const layout of optionsOf("layout")) expect(draw(locale, { ...cleared, layout }, true).html.trim(), layout).toBe("");
  });

  it("writes the popup contract with a whole-second delay, and close buttons", () => {
    const { html } = draw("en", { ...FULL, trigger: "timer", delay: 15, once: "visitor", place: "corner" }, false, "full");
    expect(html).toMatch(/data-tl-popup="timer" data-tl-popup-delay="15" data-tl-popup-once="visitor" data-tl-popup-place="corner"/);
    expect(html.match(/data-tl-popup-close/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Close"');
    expect(draw("ar", FULL, false, "full").html).toContain('aria-label="إغلاق"');
  });

  it("hides the offer and code while empty, and shows each when typed", () => {
    const none = draw("en", { ...FULL, layout: "code", prize: "", code: "" }).html;
    expect(none).not.toContain("pu__code");
    const code = draw("en", { ...FULL, layout: "code", prize: "", code: "SAVE" }).html;
    expect(code).toContain('data-setting="code"');
    expect(code).not.toContain('data-setting="prize"');
  });

  it("the chat opens the store's own WhatsApp with the message, and draws nothing without one", () => {
    const html = draw("en", { ...FULL, layout: "chat" }, false, "full").html;
    expect(html).toMatch(/href="https:\/\/wa\.me\/[^"]*text=Hi"/);
    expect(html).not.toContain("pu__media");
    expect(draw("en", { ...FULL, layout: "chat" }).html.trim()).toBe("");
    // A WhatsApp button outside the chat just hides without a number.
    expect(draw("en", { ...FULL, layout: "card", action: "whatsapp" }).html).not.toContain("pu__btn");
  });

  it("uses logical properties only, no capitals or letter-spacing, and no motion of its own", () => {
    const css = popup().css.replace(/^[\s\S]*?\.pu \{/, "");
    expect(css).not.toMatch(/(?<![\w-])(margin|padding)-(left|right)|(?<![\w-])(left|right):|text-align:\s*(left|right)|(?<![\w-])float:|(?<![\w-])width:|(?<![\w-])height:/);
    expect(css).not.toMatch(/text-transform|letter-spacing|transition|animation/);
  });

  it("runs no script and no preset promises an offer", () => {
    expect(popup().markup).not.toMatch(/<script|\son[a-z]+=|javascript:|wa\.me|popover/i);
    for (const entry of POPUP_ENTRIES) {
      const s = entry.settings ?? {};
      for (const key of ["prize", "code"]) expect(Object.values((s[key] ?? {}) as Record<string, string>).join(""), `${entry.id} ${key}`).toBe("");
      expect(JSON.stringify(s), entry.id).not.toMatch(/%|٪|free|مجان|خصم|discount/i);
    }
  });
});
