import { describe, expect, it } from "vitest";
import { IMPORT_ERROR_CODES, IMPORT_MAX_BYTES, IMPORT_NOTE_CODES } from "@workspace/store-sections/code-import-types";
import type { CodeImportSection } from "../adapter.types";
import { joinSectionFile, starterCodeProps } from "../code/code-file.lib";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import {
  NOTE_GROUP,
  defaultTicks,
  fillPrompt,
  groupNotes,
  isPasteFile,
  isPasteTooLarge,
  keepTicks,
  looksLikeWebPage,
  pageSlugFor,
  partsBytes,
  productChoices,
  suggestBlockName,
  type ConvertedPage,
} from "./paste-code.lib";

const part = (key: string, extra: Partial<CodeImportSection> = {}): CodeImportSection => ({
  key,
  name: `Part ${key}`,
  kind: "section",
  nodeId: `n-${key}`,
  props: { source: "<p>x</p>", css: "" },
  issues: [],
  notes: [],
  uses: { storeProducts: false, buyProduct: false },
  preview: { html: "<p>x</p>", css: "" },
  ...extra,
});
const page = (sections: CodeImportSection[], notes: ConvertedPage["notes"] = []): ConvertedPage => ({ ok: true, title: "T", locale: "en", sections, notes, productIds: [] });
const ISSUE = { code: "unknown_tag", message: "x" };

describe("looksLikeWebPage", () => {
  it.each(["<!DOCTYPE html><p>x</p>", '<html lang="ar">', "<style>.a{}</style>", "<script src=x></script>", "https://cdn.tailwindcss.com", "@tailwindcss/browser@4"])("knows a page: %s", (text) =>
    expect(looksLikeWebPage(text)).toBe(true),
  );
  it("leaves a section file and plain HTML alone", () => {
    const { source, css, schema } = starterCodeProps() as { source: string; css: string; schema: unknown };
    expect(looksLikeWebPage(joinSectionFile({ source, css, schema }))).toBe(false);
    expect(looksLikeWebPage('<div style="color:red"><h2>Hi</h2></div>{% stylesheet %}.a{}{% endstylesheet %}')).toBe(false);
  });
});

describe("the pasted text", () => {
  it("is capped in UTF-8 bytes, before it is sent", () => {
    expect(isPasteTooLarge("a".repeat(IMPORT_MAX_BYTES))).toBe(false);
    expect(isPasteTooLarge("ب".repeat(IMPORT_MAX_BYTES / 2 + 1))).toBe(true);
  });
  it("comes from .html, .htm and .txt files", () => {
    expect(["a.html", "A.HTM", "b.txt"].every(isPasteFile)).toBe(true);
    expect(["a.zip", "html", "a.html.exe"].some(isPasteFile)).toBe(false);
  });
});

describe("ticks", () => {
  const sections = [part("s1", { kind: "header" }), part("s2"), part("s3", { issues: [ISSUE] }), part("s4", { kind: "footer" })];
  it("leaves out the header, the footer and what can't be added", () => {
    expect([...defaultTicks(sections)]).toEqual(["s2"]);
  });
  it("keeps the seller's choice when the page is converted again", () => {
    const after = [...sections.slice(0, 2), part("s3"), part("s5")];
    // s1 was ticked by hand and s2 unticked; s3 can be added now but wasn't ticked; s5 is new.
    expect([...keepTicks(new Set(["s1"]), sections, after)]).toEqual(["s1", "s5"]);
    expect([...keepTicks(new Set(["s2"]), sections, [part("s2", { issues: [ISSUE] })])]).toEqual([]);
  });
  it("counts code as the page cap does, in bytes", () => {
    expect(partsBytes([part("a", { props: { source: "بب", css: "abc" } })])).toBe(7);
  });
});

describe("groupNotes", () => {
  const NONE = { grid: false, buy: false };
  const converted = page(
    [
      part("s1", { notes: [{ code: "buttons_need_link", params: { count: 2 } }, { code: "faq_converted" }] }),
      part("s2", { notes: [{ code: "buttons_need_link", params: { count: 1 } }, { code: "product_cards_found", params: { count: 4 } }] }),
      part("s3", { notes: [{ code: "images_missing", params: { count: 9 } }] }),
    ],
    [
      { code: "scripts_removed", params: { count: 1 } },
      { code: "fonts_removed", params: { count: 2, names: "Lora, Inter" } },
    ],
  );

  it("sums a code over the ticked parts and names them", () => {
    const notes = groupNotes(converted, new Set(["s1", "s2"]), NONE);
    expect(notes.fix.map((l) => [l.code, l.count, l.sections])).toEqual([
      ["buttons_need_link", 3, ["Part s1", "Part s2"]],
      ["product_cards_found", 4, ["Part s2"]],
    ]);
    expect(notes.look.map((l) => [l.code, l.names])).toEqual([["fonts_removed", "Lora, Inter"]]);
    expect(notes.done.map((l) => l.code)).toEqual(["faq_converted", "scripts_removed"]);
  });
  it("doesn't repeat what a control already offers", () => {
    expect(groupNotes(converted, new Set(["s2"]), { grid: true, buy: true }).fix.map((l) => l.code)).toEqual(["buttons_need_link"]);
  });
  it("finds the product choices, on or off", () => {
    expect(productChoices(converted.sections)).toEqual({ grid: true, buy: false });
    expect(productChoices([part("a", { uses: { storeProducts: true, buyProduct: true } })])).toEqual({ grid: true, buy: true });
    expect(productChoices([part("a")])).toEqual({ grid: false, buy: false });
  });
});

describe("messages", () => {
  it("say every converter error and note in both languages, and nothing else", () => {
    for (const messages of [ar, en]) {
      const { errors, note } = messages.storeEditor.paste;
      expect(Object.keys(note).sort()).toEqual([...IMPORT_NOTE_CODES].sort());
      expect(Object.keys(NOTE_GROUP).sort()).toEqual([...IMPORT_NOTE_CODES].sort());
      expect(Object.keys(errors).sort()).toEqual([...IMPORT_ERROR_CODES, "file_type", "file_unreadable"].sort());
    }
  });
  it("never name a competitor", () => {
    for (const messages of [ar, en]) {
      expect(JSON.stringify([messages.storeEditor.paste, messages.storeEditor.blocks])).not.toMatch(/shopify|easy ?orders|شوبيفاي/i);
    }
  });
  it("make a complete prompt", () => {
    for (const { storeEditor } of [ar, en]) {
      const { text, language, buy, page: wanted } = storeEditor.paste.prompt;
      const prompt = fillPrompt(text, { store: "Lamsa [page]", page: wanted, language: language.ar, buy: buy.ar });
      expect(prompt).not.toMatch(/\[(?:store|language|buy)\]/);
      expect(prompt).toContain("Lamsa");
      expect(prompt).toContain('dir="rtl"');
      expect(prompt).toMatch(/React.*JavaScript/);
      expect(prompt).toContain("https://");
    }
  });
});

describe("pageSlugFor", () => {
  it("makes a free address from the name", () => {
    expect(pageSlugFor("Summer Sale — 50% off!", [])).toBe("summer-sale-50-off");
    expect(pageSlugFor("Crème brûlée", [])).toBe("creme-brulee");
    expect(pageSlugFor("Sale", ["sale", "sale-2"])).toBe("sale-3");
  });
  it("falls back for a name without Latin letters", () => {
    expect(pageSlugFor("عروض الصيف", ["", "page"])).toBe("page-2");
  });
});

describe("suggestBlockName", () => {
  const tree = (children: unknown[]) => ({ id: "s", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children }] }) as never;
  it("takes the code's name, else the first heading in the seller's language", () => {
    expect(suggestBlockName(tree([{ id: "c", type: "code", props: { name: "Offer" }, children: [] }]), "ar")).toBe("Offer");
    const heading = { id: "h", type: "heading", props: { text: "أسئلة  <b>الشحن</b>", translations: { en: { text: "Shipping" } } }, children: [] };
    expect(suggestBlockName(tree([heading]), "ar")).toBe("أسئلة الشحن");
    expect(suggestBlockName(tree([heading]), "en")).toBe("Shipping");
    expect(suggestBlockName(tree([]), "en")).toBe("");
  });
});
