import { describe, expect, it } from "vitest";
import type { CodeBlockDef, CodeSettingDef } from "./code-file.lib";
import { isEditableSetting } from "./code-inspector.client";
import { blockTitle, groupOfSetting, initialOpenGroups, settingGroups } from "./setting-groups.lib";

const text = (id: string): CodeSettingDef => ({ type: "text", id, label: id });
const image = (id: string): CodeSettingDef => ({ type: "image_picker", id, label: id });
const check = (id: string): CodeSettingDef => ({ type: "checkbox", id, label: id });
const range = (id: string): CodeSettingDef => ({ type: "range", id, label: id, min: 0, max: 10 });
const select = (id: string): CodeSettingDef => ({ type: "select", id, label: id, options: [{ value: "a", label: "A" }] });
const header = (content: string): CodeSettingDef => ({ type: "header", content });
const help = (content: string): CodeSettingDef => ({ type: "paragraph", content });
const ids = (defs: CodeSettingDef[]) => defs.map((d) => d.id ?? `${d.type}:${String(d.content)}`);

describe("settingGroups (F-147c)", () => {
  it("starts a group at each header: the first is the main one, the rest fold", () => {
    const groups = settingGroups([text("title"), image("photo"), header("Layout"), select("layout"), check("full"), header("Section style"), range("space")], isEditableSetting);
    expect(groups.map((g) => [g.key, g.kind, g.title, ids(g.settings)])).toEqual([
      ["g0", "main", undefined, ["title", "photo"]],
      ["g1", "group", "Layout", ["layout", "full"]],
      ["g2", "group", "Section style", ["space"]],
    ]);
  });

  it("makes the first header's group the main one when nothing comes before it", () => {
    const groups = settingGroups([header("Content"), text("title"), header("Look"), select("layout")], isEditableSetting);
    expect(groups.map((g) => [g.kind, g.title])).toEqual([
      ["main", "Content"],
      ["group", "Look"],
    ]);
  });

  it("keeps help text alone before the first header with the main group", () => {
    const groups = settingGroups([help("Read me"), header("Content"), text("title"), header("Look"), select("layout")], isEditableSetting);
    expect(ids(groups[0]!.settings)).toEqual(["paragraph:Read me", "title"]);
    expect(groups).toHaveLength(2);
  });

  it("with no headers, puts texts, photos, links and pickers first and the display options under More", () => {
    const groups = settingGroups(
      [select("layout"), text("title"), help("About the photo"), image("photo"), { type: "url", id: "link" }, check("autoplay"), { type: "product_list", id: "items" }, range("speed")],
      isEditableSetting,
    );
    expect(groups.map((g) => [g.key, g.kind, ids(g.settings)])).toEqual([
      ["g0", "main", ["title", "paragraph:About the photo", "photo", "link", "items"]],
      ["more", "more", ["layout", "autoplay", "speed"]],
    ]);
  });

  it("does not fold when a section without headers has only one kind of setting", () => {
    expect(settingGroups([text("a"), image("b")], isEditableSetting).map((g) => g.kind)).toEqual(["main"]);
    expect(settingGroups([check("a"), range("b")], isEditableSetting).map((g) => [g.kind, ids(g.settings)])).toEqual([["main", ["a", "b"]]]);
    expect(settingGroups([], isEditableSetting)).toEqual([]);
  });

  it("skips settings the inspector can't edit, and a group left empty", () => {
    const unknown: CodeSettingDef = { type: "nope", id: "x", label: "X" };
    const noId: CodeSettingDef = { type: "text", label: "No id" };
    const groups = settingGroups([text("a"), unknown, header("Odd"), unknown, noId, header("Look"), check("b")], isEditableSetting);
    expect(groups.map((g) => [g.title, ids(g.settings)])).toEqual([
      [undefined, ["a"]],
      ["Look", ["b"]],
    ]);
    // Help text alone is not a group.
    expect(settingGroups([text("a"), header("Notes"), help("Only words")], isEditableSetting)).toHaveLength(1);
  });
});

describe("open groups", () => {
  const groups = settingGroups([text("title"), header("Layout"), select("layout"), header("Section style"), range("space")], isEditableSetting);

  it("opens only the main group at first", () => {
    expect([...initialOpenGroups(groups)]).toEqual(["g0"]);
  });

  it("also opens the group of the setting clicked on the page", () => {
    expect(groupOfSetting(groups, "space")).toBe("g2");
    expect([...initialOpenGroups(groups, "space")]).toEqual(["g0", "g2"]);
    expect([...initialOpenGroups(groups, "title")]).toEqual(["g0"]);
    expect(groupOfSetting(groups, "missing")).toBeUndefined();
    expect(groupOfSetting(groups, undefined)).toBeUndefined();
  });
});

describe("blockTitle", () => {
  const def: CodeBlockDef = {
    type: "question",
    name: "Question",
    settings: [image("icon"), { type: "text", id: "q", label: "Question", default: { ar: "سؤال", en: "A question" } }, { type: "richtext", id: "a", label: "Answer" }],
  };

  it("reads the first text setting in the language being edited", () => {
    expect(blockTitle(def, { id: "b1", type: "question", settings: { q: { ar: "كم مدة الشحن؟", en: "How long is shipping?" } } }, "en", "ar")).toBe("How long is shipping?");
    expect(blockTitle(def, { id: "b1", type: "question", settings: { q: { ar: "كم مدة الشحن؟", en: "" } } }, "en", "ar")).toBe("كم مدة الشحن؟");
  });

  it("uses the default text when the block has none, and skips empty texts", () => {
    expect(blockTitle(def, { id: "b1", type: "question", settings: {} }, "en", "ar")).toBe("A question");
    expect(blockTitle(def, { id: "b1", type: "question", settings: { q: { ar: " ", en: "" }, a: { ar: "<p>نعم <b>دائمًا</b></p>", en: "" } } }, "ar", "ar")).toBe("نعم دائمًا");
  });

  it("is undefined without text, and cuts long text", () => {
    expect(blockTitle({ type: "slide", name: "Slide", settings: [image("photo")] }, { id: "b1", type: "slide", settings: {} }, "en", "en")).toBeUndefined();
    const long = "x".repeat(100);
    const title = blockTitle(def, { id: "b1", type: "question", settings: { q: long } }, "en", "en")!;
    expect(title.length).toBe(60);
    expect(title.endsWith("…")).toBe(true);
  });
});
