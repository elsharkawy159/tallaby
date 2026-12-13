/**
 * Freezes today's Arabic/English content resolution (ROADMAP.md F-144a T0):
 * section copy, builder overlays, code-section texts and links. Making these
 * N-language must leave every Arabic/English output here as it is.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../config/schema";
import { codeLocalePrefix, localText } from "../code/render-code.server";
import { normalizeSettingValue, type SettingDef } from "../code/section-schema";
import { sectionText } from "../core/copy";
import { resolveSectionForLocale } from "../core/locale";

describe("sectionText (F-144a T0)", () => {
  it("keeps Arabic and English copy, with values filled in", () => {
    expect({
      ar: sectionText("navCart", "ar"),
      en: sectionText("navCart", "en"),
      arCopyright: sectionText("copyright", "ar", { year: 2026, store: "سارة" }),
      enCopyright: sectionText("copyright", "en", { year: 2026, store: "Sara" }),
      enOnlyLeft: sectionText("onlyLeft", "en", { n: 3 }),
    }).toMatchInlineSnapshot(`
      {
        "ar": "السلة",
        "arCopyright": "© 2026 سارة. جميع الحقوق محفوظة.",
        "en": "Cart",
        "enCopyright": "© 2026 Sara. All rights reserved.",
        "enOnlyLeft": "Only 3 left",
      }
    `);
  });
});

describe("resolveSectionForLocale (F-144a T0)", () => {
  const instance = {
    id: "s1",
    sectionId: "custom-section",
    version: 1,
    props: { title: "مرحبا", items: [{ label: "أ", href: "/a" }, { label: "ب", href: "/b" }] },
    translations: { en: { title: "Hello", items: [{ label: "A" }] } },
    componentTree: [
      {
        id: "n1",
        type: "heading",
        props: { text: "عنوان", level: 2, translations: { en: { text: "Title" } } },
        children: [{ id: "n2", type: "text", props: { text: "نص" }, children: [] }],
      },
    ],
  } as unknown as SectionInstance;

  it("returns the same object in the default language", () => {
    expect(resolveSectionForLocale(instance, "ar", "ar")).toBe(instance);
  });

  it("merges the English overlay into props and tree nodes", () => {
    expect(resolveSectionForLocale(instance, "en", "ar")).toMatchInlineSnapshot(`
      {
        "componentTree": [
          {
            "children": [
              {
                "children": [],
                "id": "n2",
                "props": {
                  "text": "نص",
                },
                "type": "text",
              },
            ],
            "id": "n1",
            "props": {
              "level": 2,
              "text": "Title",
              "translations": {
                "en": {
                  "text": "Title",
                },
              },
            },
            "type": "heading",
          },
        ],
        "id": "s1",
        "props": {
          "items": [
            {
              "href": "/a",
              "label": "A",
            },
            {
              "href": "/b",
              "label": "ب",
            },
          ],
          "title": "Hello",
        },
        "sectionId": "custom-section",
        "translations": {
          "en": {
            "items": [
              {
                "label": "A",
              },
            ],
            "title": "Hello",
          },
        },
        "version": 1,
      }
    `);
  });

  it("keeps a section with no overlay and no tree unchanged", () => {
    const plain = { id: "s2", sectionId: "x", version: 1, props: { title: "t" } } as unknown as SectionInstance;
    expect(resolveSectionForLocale(plain, "en", "ar")).toBe(plain);
  });

  it("uses the base props for an English-default store seen in Arabic with no Arabic overlay", () => {
    expect(resolveSectionForLocale(instance, "ar", "en").props).toEqual(instance.props);
  });
});

describe("code sections (F-144a T0)", () => {
  it("keeps localText: the request language, else the other one", () => {
    expect({
      plain: localText("نص", "en"),
      ar: localText({ ar: "مرحبا", en: "Hello" }, "ar"),
      en: localText({ ar: "مرحبا", en: "Hello" }, "en"),
      enMissing: localText({ ar: "مرحبا" }, "en"),
      enEmpty: localText({ ar: "مرحبا", en: "" }, "en"),
      arMissing: localText({ en: "Hello" }, "ar"),
      neither: localText({ fr: "Bonjour" }, "ar"),
      number: localText(3, "ar"),
      nullish: localText(null, "en"),
    }).toMatchInlineSnapshot(`
      {
        "ar": "مرحبا",
        "arMissing": "Hello",
        "en": "Hello",
        "enEmpty": "مرحبا",
        "enMissing": "مرحبا",
        "neither": "",
        "nullish": "",
        "number": "",
        "plain": "نص",
      }
    `);
  });

  it("keeps codeLocalePrefix", () => {
    expect({
      "ar on ar store": codeLocalePrefix("ar", "ar"),
      "en on ar store": codeLocalePrefix("en", "ar"),
      "ar on en store": codeLocalePrefix("ar", "en"),
      "en on en store": codeLocalePrefix("en", "en"),
      "ar on unknown": codeLocalePrefix("ar", null),
      "en on unknown": codeLocalePrefix("en", undefined),
    }).toMatchInlineSnapshot(`
      {
        "ar on ar store": "",
        "ar on en store": "/ar",
        "ar on unknown": "",
        "en on ar store": "/en",
        "en on en store": "",
        "en on unknown": "/en",
      }
    `);
  });

  it("keeps normalizeSettingValue for text settings", () => {
    const def = (type: "text" | "textarea" | "inline_richtext" | "richtext") => ({ id: "title", label: "Title", type }) as SettingDef;
    expect({
      string: normalizeSettingValue(def("text"), "Hi"),
      both: normalizeSettingValue(def("text"), { ar: "مرحبا", en: "Hello" }),
      arOnly: normalizeSettingValue(def("textarea"), { ar: "مرحبا" }),
      enOnly: normalizeSettingValue(def("richtext"), { en: "<p>Hi</p>" }),
      otherKey: normalizeSettingValue(def("text"), { fr: "Bonjour" }),
      extraKey: normalizeSettingValue(def("text"), { ar: "مرحبا", fr: "Bonjour" }),
      number: normalizeSettingValue(def("text"), 3),
      nullish: normalizeSettingValue(def("inline_richtext"), null),
      tooLong: (normalizeSettingValue(def("text"), "x".repeat(1200)) as { ar: string }).ar.length,
    }).toMatchInlineSnapshot(`
      {
        "arOnly": {
          "ar": "مرحبا",
          "en": "",
        },
        "both": {
          "ar": "مرحبا",
          "en": "Hello",
        },
        "enOnly": {
          "ar": "",
          "en": "<p>Hi</p>",
        },
        "extraKey": {
          "ar": "مرحبا",
          "en": "",
        },
        "nullish": undefined,
        "number": undefined,
        "otherKey": undefined,
        "string": {
          "ar": "Hi",
          "en": "Hi",
        },
        "tooLong": 1000,
      }
    `);
  });
});
