import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../config/schema";
import { libraryEntryInstance, LIQUID_LIBRARY } from "../templates/kit/library";
import { editorAgentModelOutputSchema, editorAgentModelOutputWithSuggestionsSchema } from "./model-output";
import { fallbackPhotoAsks, hasPhotoSlot, isPhotoRequest, photoAsksOf, photoSectionOf, photoSlotOp, pickedCategories, sectionCategoryPick, sectionPhotoSlots } from "./photo-slots";
import { applySectionOps } from "./section-ops";

const tree = (id: string, children: unknown[], label = "Hero") =>
  ({ id, sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: `${id}-root`, type: "section", props: { label }, children }] }) as unknown as SectionInstance;
const hero = tree("s-hero", [
  { id: "n-img", type: "image", props: { src: "/a.jpg" }, children: [] },
  { id: "n-bound", type: "image", props: { bind: "image" }, children: [] },
  { id: "n-logo", type: "image", props: { src: "/l.png", field: "logo" }, children: [] },
  { id: "n-title", type: "heading", props: { text: "x" }, children: [] },
]);
const list = tree("s-list", [{ id: "n-cats", type: "categoryList", props: { level: "top", limit: 4 }, children: [] }], "الأقسام");
const fromLibrary = (test: (s: SectionInstance) => boolean) => {
  for (const entry of LIQUID_LIBRARY) {
    const s = libraryEntryInstance(entry, { id: "s-code", defaultLocale: "ar" });
    if (test(s)) return s;
  }
  throw new Error("no library entry");
};
const kinds = (s: SectionInstance) => sectionPhotoSlots(s, "en").map((x) => x.slot.kind);
const code = fromLibrary((s) => kinds(s).includes("setting"));
const blocks = fromLibrary((s) => kinds(s).includes("block"));
const cats = fromLibrary((s) => sectionCategoryPick(s) !== null);
const categories = [{ id: "11111111-1111-4111-8111-111111111111", name: "Dresses", nameAr: "فساتين" }, { id: "22222222-2222-4222-8222-222222222222", name: "حقائب", nameAr: null }];
const ask = (rows: object[], sections = [hero, list]) => photoAsksOf(rows as never, { sections, categories, uiLocale: "ar" });

describe("photoAsksOf", () => {
  it("keeps real photo places only, once each", () => {
    expect(ask([{ sectionId: "s-hero", nodeId: "n-img", query: "red dress" }, { sectionId: "s-hero", nodeId: "n-img", query: "again" }])).toEqual([
      { slot: { kind: "node", sectionId: "s-hero", nodeId: "n-img" }, label: "Hero", query: "red dress" },
    ]);
    expect(ask([{ sectionId: "s-hero", nodeId: "s-hero-root", query: "shop" }])[0]!.slot).toEqual({ kind: "node", sectionId: "s-hero", nodeId: "s-hero-root" });
    for (const bad of [{ nodeId: "n-bound" }, { nodeId: "n-logo" }, { nodeId: "n-title" }, { nodeId: "n-gone" }, { settingId: "image" }, {}]) expect(ask([{ sectionId: "s-hero", query: "x y", ...bad }]), JSON.stringify(bad)).toEqual([]);
    expect(ask([{ sectionId: "s-other", nodeId: "n-img", query: "x" }, null as never])).toEqual([]);
  });

  it("a setting and a block of a code section", () => {
    for (const section of [code, blocks]) {
      for (const { slot } of sectionPhotoSlots(section, "en")) {
        if (slot.kind === "category") throw new Error("not here");
        expect(ask([{ ...slot, query: "x y" }], [section]).map((a) => a.slot)).toEqual([slot]);
        expect(hasPhotoSlot(slot, [section])).toBe(true);
        expect(hasPhotoSlot(slot, [hero])).toBe(false);
      }
    }
  });

  it("a category only from the given list, by its short id, named in the seller's language", () => {
    expect(ask([{ categoryId: "c1", query: "summer dresses!!" }, { categoryId: "c2", query: "حقائب" }, { categoryId: "c3", query: "x" }, { categoryId: "33333333-3333-4333-8333-333333333333", query: "x" }])).toEqual([
      { slot: { kind: "category", categoryId: categories[0]!.id }, label: "فساتين", query: "summer dresses" },
      { slot: { kind: "category", categoryId: categories[1]!.id }, label: "حقائب", query: "" },
    ]);
  });

  it("the op it makes is one the editor applies", () => {
    for (const section of [hero, code, blocks]) {
      const { slot } = sectionPhotoSlots(section, "en")[0]!;
      const op = photoSlotOp(slot, "https://x.co/new.jpg", "New")!;
      const done = applySectionOps({ sections: [section] }, [op], { target: { kind: "page", sectionId: section.id }, defaultLocale: "ar", allowCode: true });
      expect(done.rejected).toEqual([]);
      expect(JSON.stringify(done.content)).toContain("https://x.co/new.jpg");
    }
    expect(photoSlotOp({ kind: "category", categoryId: "x" }, "/a", "")).toBeNull();
  });
});

describe("categories a section draws", () => {
  const all = [{ id: "a", parentId: null }, { id: "b", parentId: "a" }, { id: "c", parentId: null }];
  it("reads tree and code lists", () => {
    expect(sectionCategoryPick(list)).toEqual({ topOnly: true, limit: 4 });
    expect(sectionCategoryPick(cats)).not.toBeNull();
    expect(sectionCategoryPick(hero)).toBeNull();
    expect(pickedCategories({ topOnly: true }, all).map((c) => c.id)).toEqual(["a", "c"]);
    expect(pickedCategories({ ids: ["c", "zz", "a"] }, all).map((c) => c.id)).toEqual(["c", "a"]);
    expect(pickedCategories({ limit: 1 }, all)).toHaveLength(1);
  });
});

describe("photo requests by code", () => {
  it("tells them from other requests", () => {
    for (const yes of ["غير صور الأقسام", "غيّر صورة القسم", "عايز صورة تانية للبانر", "Change the section image", "replace the hero photo", "بدّل الصور"]) expect(isPhotoRequest(yes), yes).toBe(true);
    for (const no of ["كبّر الصورة", "غيّر حجم الصورة", "change the title", "add a photo gallery", "غيّر اللوجو", "make the photo round"]) expect(isPhotoRequest(no), no).toBe(false);
  });
  it("finds the one section, and its places when the model named none", () => {
    expect(photoSectionOf("غير صور الأقسام", [hero, list])).toBe("s-list");
    expect(photoSectionOf("غيّر صور الفئات", [hero, list])).toBe("s-list");
    expect(photoSectionOf("change the hero photo", [hero, list])).toBe("s-hero");
    expect(photoSectionOf("غير الصور", [hero, list])).toBeNull();
    expect(fallbackPhotoAsks("غير صور الأقسام", { section: list, categories, uiLocale: "ar" }).map((a) => a.query)).toEqual(["Dresses", ""]);
    expect(fallbackPhotoAsks("change this photo", { section: hero, categories: [], uiLocale: "en" })).toHaveLength(1);
    expect(fallbackPhotoAsks("make it blue", { section: hero, categories, uiLocale: "en" })).toEqual([]);
  });
});

it("both output schemas take photos, null or nothing", () => {
  const photo = { sectionId: "s", nodeId: null, settingId: "image", blockId: null, categoryId: null, query: "red dress" };
  for (const schema of [editorAgentModelOutputSchema, editorAgentModelOutputWithSuggestionsSchema]) {
    for (const photos of [[photo], null, undefined]) expect(schema.safeParse({ reply: "x", ops: [], suggestions: null, photos }).success).toBe(true);
    expect(schema.safeParse({ reply: "x", ops: [], suggestions: null, photos: [{ query: 1 }] }).success).toBe(false);
  }
});
