import { describe, expect, it } from "vitest";
import { LIQUID_LIBRARY, libraryEntryInstance } from "@workspace/store-sections/liquid-library";
import { groupSettings, readCodeSchema, type CodeSettingDef } from "./code-file.lib";
import { isEditableSetting } from "./code-inspector.client";

/** Every schema of the library, as the editor reads it from the stored section. */
const schemas = LIQUID_LIBRARY.map((entry) => {
  const instance = libraryEntryInstance(entry, { id: `t-${entry.id}`, defaultLocale: "ar" });
  return { id: entry.id, schema: readCodeSchema(instance.componentTree![0]!.children[0]!.props.schema) };
});

describe("Liquid library settings in the inspector (F-146c)", () => {
  it("has an input for every setting type the library uses, in sections and blocks", () => {
    const missing: string[] = [];
    for (const { id, schema } of schemas) {
      const defs: CodeSettingDef[] = [...schema.settings, ...schema.blocks.flatMap((block) => block.settings)];
      for (const def of defs) if (!isEditableSetting(def)) missing.push(`${id}: ${def.type} ${def.id ?? ""}`);
    }
    expect(missing).toEqual([]);
  });

  it("covers the types the kit is written with", () => {
    const types = new Set(schemas.flatMap(({ schema }) => [...schema.settings, ...schema.blocks.flatMap((b) => b.settings)].map((d) => d.type)));
    // A guard that the library really is read (not an empty list).
    for (const type of ["text", "url", "image_picker", "select"]) expect(types.has(type)).toBe(true);
    for (const type of ["select", "range", "color", "checkbox", "richtext", "image_picker", "url", "product_list", "collection_list", "video_url", "textarea", "datetime", "form"]) {
      expect(isEditableSetting({ type, id: "x", label: "X", ...(type === "select" && { options: [{ value: "a", label: "A" }] }) })).toBe(true);
    }
    expect(isEditableSetting({ type: "header", content: "Look" })).toBe(true);
    expect(isEditableSetting({ type: "nope", id: "x", label: "X" })).toBe(false);
  });
});

describe("groupSettings", () => {
  const text = (id: string): CodeSettingDef => ({ type: "text", id, label: id });

  it("keeps a schema without headers as one group with no title", () => {
    expect(groupSettings([text("a"), text("b")])).toEqual([{ settings: [text("a"), text("b")] }]);
  });

  it("starts a group at each header, settings before the first header first", () => {
    const look: CodeSettingDef = { type: "header", content: { ar: "الشكل", en: "Look" } };
    const words: CodeSettingDef = { type: "header", content: "Words" };
    expect(groupSettings([text("a"), look, text("b"), text("c"), words, text("d")])).toEqual([
      { settings: [text("a")] },
      { title: look.content, settings: [text("b"), text("c")] },
      { title: "Words", settings: [text("d")] },
    ]);
  });

  it("drops a header with nothing under it", () => {
    expect(groupSettings([{ type: "header", content: "Empty" }, { type: "header", content: "Look" }, text("a")])).toEqual([{ title: "Look", settings: [text("a")] }]);
    expect(groupSettings([])).toEqual([]);
  });
});
