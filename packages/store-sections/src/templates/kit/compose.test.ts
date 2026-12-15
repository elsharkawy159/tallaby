import { describe, expect, it } from "vitest";
import { splitSectionFile } from "../../code/section-file";
import { BASE_CSS, composeSection, kitSections, type KitSection } from "./index";

// `style: false`: these tests read the file as written; the shared style settings have their own test (`section-style.test.ts`).
const tiny: KitSection = {
  style: false,
  markup: `<p class="k">{{ section.settings.text }}</p>`,
  css: `.k { color: var(--sf-ink); }`,
  schema: { name: "Tiny", settings: [{ id: "text", type: "text", label: "Text", default: "Hi" }] },
};

describe("composeSection", () => {
  it("round-trips through splitSectionFile", () => {
    const parts = splitSectionFile(composeSection(tiny));
    expect(parts.issues).toEqual([]);
    expect(parts.source).toBe(tiny.markup);
    expect(parts.css).toBe(tiny.css);
    expect(parts.schema).toMatchObject({ name: "Tiny" });
  });

  it("throws when the file is over 64 KB", () => {
    expect(() => composeSection({ ...tiny, css: `.k{}/*${"x".repeat(65 * 1024)}*/` })).toThrow(/64 KB/);
  });

  it("throws on 64 KB when the markup is the big part and the css is small", () => {
    expect(() => composeSection({ ...tiny, markup: `<p>${"x".repeat(65 * 1024)}</p>` })).toThrow(/64 KB/);
  });

  it("throws when the css is over its 32 KB cap", () => {
    expect(() => composeSection({ ...tiny, css: `.k{}/*${"x".repeat(40 * 1024)}*/` })).toThrow(/stylesheet is too long/);
  });

  it("accepts BASE_CSS as real CSS", () => {
    const parts = splitSectionFile(composeSection({ ...tiny, css: BASE_CSS }));
    expect(parts.issues).toEqual([]);
    expect(parts.css).toBe(BASE_CSS);
  });

  it.each([`{% render 'x' %}`, `{% include 'x' %}`, `{% section 'x' %}`, `{% sections 'x' %}`, `{% javascript %}alert(1){% endjavascript %}`])("throws on %s", (tag) => {
    expect(() => composeSection({ ...tiny, markup: `${tiny.markup}${tag}` })).toThrow(/blocked/);
  });

  it("throws on an invalid schema", () => {
    expect(() => composeSection({ ...tiny, schema: { name: "x", settings: [{ id: "A", type: "nope" }] } })).toThrow();
  });
});

describe("kitSections", () => {
  it("makes an instance with the key-prefixed id and one code node", () => {
    const instance = kitSections("t")("a", tiny, { text: "Yo" });
    expect(instance.id).toBe("t-a");
    const code = instance.componentTree?.[0]?.children;
    expect(code).toHaveLength(1);
    expect(code?.[0]?.type).toBe("code");
    expect((code?.[0]?.props as { settings: Record<string, unknown> }).settings.text).toEqual({ ar: "Yo", en: "Yo" });
  });
});

describe("BASE_CSS", () => {
  it("uses logical properties only and no physical left/right", () => {
    expect(BASE_CSS).not.toMatch(/(margin|padding|border)-(left|right)|(?<![-\w])(left|right)\s*:|text-align\s*:\s*(left|right)/);
  });
});
