import { describe, expect, it } from "vitest";
import { MAX_SITE_FILE_BYTES } from "@workspace/lib/store-sites/site-files";
import { saveFileSchema } from "../code/server/code-editor.dto";
import { CODE_PREVIEW_MAX_VALUES_BYTES, codePreviewInputSchema } from "./code-preview.dto";

const UUID = "3f2b8c1e-4a5d-4e6f-9a7b-1c2d3e4f5a6b";
const valid = { nodeId: "code_1-A", file: "<p>{{ section.settings.title }}</p>", settings: { title: { ar: "أ", en: "A" } }, blocks: [], locale: "ar" };

const ok = (over: Record<string, unknown>) => codePreviewInputSchema.safeParse({ ...valid, ...over }).success;

describe("codePreviewInputSchema", () => {
  it("accepts a normal draft, with or without page and product ids", () => {
    expect(ok({})).toBe(true);
    expect(ok({ pageId: UUID, productId: UUID, locale: "en" })).toBe(true);
  });

  it("checks the node id", () => {
    expect(ok({ nodeId: "" })).toBe(false);
    expect(ok({ nodeId: "a b" })).toBe(false);
    expect(ok({ nodeId: 'x"]{}' })).toBe(false);
    expect(ok({ nodeId: "a".repeat(65) })).toBe(false);
    expect(ok({ nodeId: "a".repeat(64) })).toBe(true);
  });

  it("checks the locale and the ids", () => {
    expect(ok({ locale: "fr" })).toBe(false);
    expect(ok({ pageId: "home" })).toBe(false);
    expect(ok({ productId: "1; drop table" })).toBe(false);
  });

  it("caps the file in UTF-8 bytes, at the size a save takes", () => {
    const saves = (text: string) => saveFileSchema.safeParse({ fileId: "theme", text, baseVersion: 1 }).success;
    // Arabic letters are 2 bytes each.
    for (const letter of ["a", "ب"]) {
      const most = MAX_SITE_FILE_BYTES / Buffer.byteLength(letter);
      for (const length of [most, most + 1]) {
        const file = letter.repeat(length);
        expect(ok({ file })).toBe(length === most);
        expect(saves(file)).toBe(length === most);
      }
    }
    expect(ok({ file: 42 })).toBe(false);
  });

  it("caps settings and blocks together, and refuses values JSON can't hold", () => {
    const half = "x".repeat(CODE_PREVIEW_MAX_VALUES_BYTES / 2);
    expect(ok({ settings: { a: half }, blocks: [half] })).toBe(false);
    expect(ok({ settings: { a: "x".repeat(1000) } })).toBe(true);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(ok({ settings: cyclic })).toBe(false);
  });
});

describe("the draft header or footer of a theme file", () => {
  const instance = { id: "h", sectionId: "custom-section", version: 1, props: {}, componentTree: [] };
  it("is checked like a saved one, and capped", () => {
    expect(ok({ chrome: { part: "header", instance } })).toBe(true);
    expect(ok({ chrome: { part: "card", instance } })).toBe(false);
    expect(ok({ chrome: { part: "header", instance: { id: "h" } } })).toBe(false);
    expect(ok({ chrome: { part: "header", instance: { ...instance, props: { x: "a".repeat(CODE_PREVIEW_MAX_VALUES_BYTES) } } } })).toBe(false);
  });
});
