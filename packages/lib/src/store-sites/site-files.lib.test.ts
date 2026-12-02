import { describe, expect, it } from "vitest";
import { validatePageContent, validateSiteConfig, type SectionInstance, type SiteConfig } from "@workspace/store-sections";
import { codeNodeFromFile, CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import { CODE_TEMPLATES } from "@workspace/store-sections/templates";
import { chromeWithCode, codeSection, replaceCards, type SavedBlock } from "./blocks.lib";
import {
  applyCodeValues,
  applyFile,
  blockFileId,
  codeNodeOfFile,
  codeValuesOf,
  draftWithChange,
  fileSlug,
  fileVersion,
  isSectionHidden,
  jsonPathOffset,
  mergeVersions,
  pageFileId,
  parseFileId,
  siteFiles,
  siteVersions,
  validatorIssues,
  withSectionHidden,
  type SiteDraft,
} from "./site-files.lib";

const ids = () => {
  let n = 0;
  return () => `new-${++n}`;
};
const rawCode = {
  name: "عرض الصيف",
  source: '<div class="x">{{ section.settings.title }}</div>',
  css: ".x { color: red }",
  schema: { name: "Offer", settings: [{ type: "text", id: "title", label: "Title" }] },
  settings: { title: { ar: "أهلا", en: "Hello" } },
};
/** As a save stores it. */
const stored = (instance: SectionInstance): SectionInstance => {
  const result = validatePageContent({ sections: [instance] }, { serverChecks: CODE_SERVER_CHECKS });
  if (!result.success) throw new Error(JSON.stringify(result.issues));
  return result.data.sections[0]!;
};
const codeInstance = (extra: Record<string, unknown> = {}) => stored(codeSection({ ...rawCode, ...extra }, ids()));
const tree = (id: string, extra: Partial<SectionInstance> = {}, props: Record<string, unknown> = {}): SectionInstance => ({
  id,
  sectionId: "custom-section",
  version: 1,
  props: {},
  componentTree: [{ id: `${id}-r`, type: "section", props, children: [] }],
  ...extra,
});

function draftOf(config: SiteConfig, blocks: SavedBlock[] = []): SiteDraft {
  return {
    defaultLocale: "ar",
    designSystem: config.designSystem,
    header: config.header,
    footer: config.footer,
    pages: config.pages.map((page, i) => ({ id: `page-${i}`, slug: page.slug, isHome: page.isHome, content: page.content })),
    blocks,
  };
}
const template = (key: string) => {
  const result = validateSiteConfig(CODE_TEMPLATES.find((t) => t.key === key)!.config());
  if (!result.success) throw new Error("template");
  return draftOf(result.data);
};
const withSections = (...sections: SectionInstance[]): SiteDraft => ({
  ...template("tallaby-classic"),
  pages: [{ id: "p1", slug: "home", isHome: true, content: { sections } }],
});

describe("files of a draft", () => {
  it.each(CODE_TEMPLATES.map((t) => t.key))("%s: every file puts back exactly what it came from", (key) => {
    const draft = template(key);
    const files = siteFiles(draft);
    expect(files.map((f) => f.id)).toEqual(["theme", "header", "footer", ...draft.pages.flatMap((p) => p.content.sections.map((s) => pageFileId(p.id, s.id)))]);
    expect(new Set(files.map((f) => f.path)).size).toBe(files.length);
    for (const file of files) {
      expect(file.path, file.id).toMatch(/^(?:theme|parts|pages\/[a-z0-9-]+)\/[a-z0-9-]+\.json$/);
      const applied = applyFile(draft, file.id, file.text);
      if (!applied.success) throw new Error(`${file.path}: ${JSON.stringify(applied)}`);
      const change = applied.change;
      if (change.type === "theme") expect(change.designSystem).toEqual(draft.designSystem);
      else if (change.type === "chrome") expect(change.instance).toEqual(draft[change.part]);
      else if (change.type === "page") expect(change.content).toEqual(draft.pages.find((p) => p.id === change.pageId)!.content);
      else throw new Error(change.type);
    }
  });

  it("writes code as .liquid and puts it back, with the settings, blocks and section around it kept", () => {
    const base = template("kasr");
    const cards = base.pages.map((page) => ({ ...page, content: { sections: replaceCards(page.content, rawCode, ids()).content.sections.map(stored) } }));
    const instance = { ...codeInstance(), style: { marginTop: 8 } };
    const draft: SiteDraft = {
      ...base,
      header: stored(chromeWithCode("header", base.header, rawCode, ids())),
      footer: stored(chromeWithCode("footer", base.footer, rawCode, ids())),
      pages: cards.map((page, i) => (i ? page : { ...page, content: { sections: [...page.content.sections, instance] } })),
      blocks: [{ id: "b1", name: "مقاسات", kind: "code", updatedAt: "2026-12-02 10:00:00+00", instance }],
    };
    const byId = new Map(siteFiles(draft).map((f) => [f.id, f]));
    expect(byId.get("header")!.path).toBe("parts/header.liquid");
    expect(byId.get("footer")!.path).toBe("parts/footer.liquid");
    expect(byId.get("card")!.path).toBe("parts/product-card.liquid");
    expect(byId.get(blockFileId("b1"))).toMatchObject({ path: "blocks/mqasat.liquid", title: { ar: "مقاسات", en: "مقاسات" } });
    const file = byId.get(pageFileId("page-0", instance.id))!;
    expect(file).toMatchObject({ path: "pages/home/ard-alsyf.liquid", title: { ar: "عرض الصيف", en: "عرض الصيف" } });
    expect(file.text).toContain("{% stylesheet %}");

    const codeFromFile = codeNodeFromFile;
    expect(applyFile(draft, file.id, file.text, { codeFromFile })).toMatchObject({ success: true, change: { content: draft.pages[0]!.content } });
    expect(applyFile(draft, "header", byId.get("header")!.text, { codeFromFile })).toEqual({ success: true, change: { type: "chrome", part: "header", instance: draft.header } });
    expect(applyFile(draft, blockFileId("b1"), byId.get(blockFileId("b1"))!.text, { codeFromFile })).toEqual({ success: true, change: { type: "block", blockId: "b1", instance } });
    const card = applyFile(draft, "card", byId.get("card")!.text.replace('class="x"', 'class="y"'), { codeFromFile });
    expect(card).toMatchObject({ success: true, change: { type: "card", code: { settings: rawCode.settings, source: expect.stringContaining('class="y"') } } });
    // Without the server's checks (in the browser) the same file gives the same code.
    const local = applyFile(draft, file.id, file.text);
    if (!local.success || local.change.type !== "page") throw new Error("local");
    expect(stored(local.change.content.sections.at(-1)!)).toEqual(instance);
  });

  it("names files by design, name or order, unique in their folder and the same every time", () => {
    const draft = withSections(
      tree("a", { source: "hero-split@2" }),
      tree("b", { source: "hero-split@2" }),
      tree("c"),
      tree("d"),
      { ...codeInstance({ name: "Hero split" }), id: "e" },
      { ...codeInstance({ name: "🎉" }), id: "f" },
      { ...codeInstance({ name: undefined }), id: "g" },
    );
    const names = siteFiles(draft).filter((f) => f.id.startsWith("page:")).map((f) => f.path);
    expect(names).toEqual(
      ["hero-split.json", "hero-split-2.json", "section.json", "section-2.json", "hero-split-3.liquid", "section-3.liquid", "offer.liquid"].map((name) => `pages/home/${name}`),
    );
    expect(siteFiles(structuredClone(draft))).toEqual(siteFiles(draft));
  });

  it("slugs Arabic names", () => {
    expect(fileSlug("الأسئلة الشائعة ٢")).toBe("alasyla-alshayaa-2");
    expect(fileSlug("  Été & Co.  ")).toBe("ete-co");
    expect(fileSlug("🎉")).toBe("");
    expect(fileSlug("a".repeat(200)).length).toBeLessThanOrEqual(50);
  });

  it("titles a section in both languages whatever the store's default is", () => {
    const title = (draft: SiteDraft) => siteFiles(draft).find((f) => f.id.startsWith("page:"))!.title;
    expect(title(withSections(tree("a", {}, { label: "بانر", translations: { en: { label: "Hero" } } })))).toEqual({ ar: "بانر", en: "Hero" });
    expect(title({ ...withSections(tree("a", {}, { label: "Hero", translations: { ar: { label: "بانر" } } })), defaultLocale: "en" })).toEqual({ ar: "بانر", en: "Hero" });
    expect(title(withSections(tree("a", {}, { label: "بانر" })))).toEqual({ ar: "بانر", en: "بانر" });
  });
});

describe("problems in a file", () => {
  const draft = template("tallaby-classic");
  const file = siteFiles(draft).find((f) => f.id.startsWith("page:"))!;

  it("places a JSON error at its line and column", () => {
    expect(applyFile(draft, "theme", '{\n  "colors": {\n    "primary": #fff\n  }\n}')).toEqual({
      success: false,
      error: "invalid_content",
      issues: [expect.objectContaining({ code: "json_invalid", line: 3, column: 16, params: { detail: 'unexpected "#"' } })],
    });
    for (const text of ["", "[]", "null", "5"]) expect(applyFile(draft, file.id, text)).toMatchObject({ success: false, error: "invalid_content", issues: [{ line: 1, column: 1 }] });
  });

  it("places a schema problem at the value it is about", () => {
    const json = JSON.parse(file.text) as SectionInstance;
    json.componentTree![0]!.children[0]!.type = "customCode" as never;
    const text = JSON.stringify(json, null, 2);
    const result = applyFile(draft, file.id, text);
    if (result.success || result.error !== "invalid_content") throw new Error("expected issues");
    expect(result.issues[0]).toMatchObject({ code: "invalid_schema", params: { path: "componentTree.0.children.0.type" } });
    expect(text.split("\n")[result.issues[0]!.line! - 1]).toContain('"customCode"');
    expect(applyFile(draft, "theme", '{ "colors": { "primary": "url(x)" } }')).toMatchObject({ issues: [{ code: "invalid_schema", params: { path: "colors.primary" }, line: 1, column: 15 }] });
  });

  it("keeps the section's id whatever the text says", () => {
    const result = applyFile(draft, file.id, JSON.stringify({ ...JSON.parse(file.text), id: "stolen" }));
    expect(result.success && result.change.type === "page" && result.change.content.sections[0]!.id).toBe(draft.pages[0]!.content.sections[0]!.id);
  });

  it("places code problems in the file, not in the stored template or stylesheet", () => {
    const code = withSections(codeInstance());
    const id = siteFiles(code).find((f) => f.kind === "liquid")!.id;
    const text = '{% schema %}\n{ "name": "x" }\n{% endschema %}\n<p>ok</p>\n<script>1</script>\n{% stylesheet %}\n.a { color: red }\n@import "x";\n{% endstylesheet %}\n';
    const result = applyFile(code, id, text, { codeFromFile: codeNodeFromFile });
    if (result.success || result.error !== "invalid_content") throw new Error("expected issues");
    expect(result.issues.find((i) => i.code === "blocked_script")).toMatchObject({ line: 5, column: 1 });
    expect(result.issues.find((i) => i.code.startsWith("css_"))).toMatchObject({ line: 8, column: 1 });
    expect(result.issues.some((i) => "field" in i)).toBe(false);
  });

  it("maps the validator's issues, and gives none a position in another section", () => {
    const text = '{\n  "componentTree": [\n    { "id": "x" }\n  ]\n}';
    const issues = [
      { code: "tree_too_deep" as const, path: ["sections", 1, "componentTree"], message: "> 20" },
      { code: "invalid_code" as const, detail: "blocked_script", path: ["sections", 0, "componentTree", 0, "props", "source"], message: "no", line: 9, column: 9 },
    ];
    expect(validatorIssues({ kind: "json", text }, issues, ["sections", 1])).toEqual([
      { code: "tree_too_deep", message: "> 20", params: { detail: "> 20", path: "componentTree" }, line: 2, column: 3 },
      { code: "blocked_script", message: "no", params: { detail: "no", path: "sections.0.componentTree.0.props.source" } },
    ]);
  });

  it("finds paths in JSON with odd keys and strings", () => {
    const value = { 'a"]': ["x,}", { b: -1.5e3, c: [true, null, { d: "é\\" }] }], z: {} };
    for (const json of [JSON.stringify(value), JSON.stringify(value, null, 3)]) {
      expect(json.slice(jsonPathOffset(json, ['a"]', 1, "c", 2, "d"]))).toMatch(/^"d"/);
      expect(json.slice(jsonPathOffset(json, ["z", "missing"]))).toMatch(/^"z"/);
      expect(jsonPathOffset(json, ["missing"])).toBe(0);
    }
  });

  it("finds nothing for a file that isn't there", () => {
    for (const id of ["card", "nope", "page:page-0:nope", "page:nope:x", "block:nope", "page:"]) expect(applyFile(draft, id, "{}")).toEqual({ success: false, error: "not_found" });
    expect(applyFile({ ...draft, header: null }, "header", "{}")).toEqual({ success: false, error: "not_found" });
  });
});

describe("the values of a code file's fields", () => {
  const code = codeInstance();
  const config = template("tallaby-classic");
  const draft: SiteDraft = {
    ...draftOf(config, [{ id: "b1", name: "B", kind: "code", updatedAt: "t", instance: code }]),
    header: chromeWithCode("header", config.header, rawCode, ids()),
  };
  draft.pages = draft.pages.map((page, i) => ({ ...page, content: replaceCards(i === 0 ? { ...page.content, sections: [...page.content.sections, code] } : page.content, rawCode, ids()).content }));
  const values = { settings: { title: { ar: "جديد", en: "New" } }, blocks: [] };

  it("change nothing but themselves, wherever the code is", () => {
    for (const id of ["header", "card", pageFileId("page-0", code.id), blockFileId("b1")]) {
      const next = draftWithChange(draft, applyCodeValues(draft, id, values)!, ids());
      expect(codeValuesOf(codeNodeOfFile(next, id)!), id).toEqual(values);
      const code = (d: SiteDraft) => siteFiles(d).filter((f) => f.kind === "liquid").map((f) => [f.id, f.text]);
      expect(code(next), id).toEqual(code(draft));
    }
  });
  it("are only a code file's", () => {
    for (const id of ["theme", "footer", pageFileId("page-0", draft.pages[0]!.content.sections[0]!.id), pageFileId("page-0", "gone"), blockFileId("gone"), "x"]) {
      expect(applyCodeValues(draft, id, values), id).toBeNull();
    }
  });
  it("can't bring other code along", () => {
    const change = applyCodeValues(draft, "header", { ...values, source: "<b>x</b>" } as never)!;
    expect(codeNodeOfFile(draftWithChange(draft, change, ids()), "header")!.props.source).toBe(rawCode.source);
  });
});

describe("ids and versions", () => {
  it("reads ids back, section ids with a colon too", () => {
    expect(parseFileId(pageFileId("p", "a:b"))).toEqual({ type: "page", pageId: "p", sectionId: "a:b" });
    expect(parseFileId("theme")).toEqual({ type: "theme" });
    expect(parseFileId("theme.json")).toBeNull();
  });

  it("gives each file its own version and merges what a save changed", () => {
    const draft = { ...withSections(codeInstance()), blocks: [{ id: "b", name: "B", kind: "tree" as const, updatedAt: "t1", instance: codeInstance() }] };
    const versions = siteVersions(draft, { pages: { p1: 3 }, chromeVersion: 5, designVersion: 7 });
    expect(["theme", "header", "footer", "card", "page:p1:x", "block:b", "page:p2:x", "nope"].map((id) => fileVersion(id, versions))).toEqual([7, 5, 5, null, 3, "t1", null, null]);
    expect(mergeVersions(versions, { pages: { p2: 1 }, card: "c" })).toEqual({ ...versions, pages: { p1: 3, p2: 1 }, card: "c" });
  });
});

describe("hidden sections", () => {
  const plain = codeInstance();

  it("hides on every device and shows again, through the validator", () => {
    const styled = stored({ ...plain, style: { marginTop: 4 }, breakpointStyles: { mobile: { marginTop: 2 } } });
    const hidden = stored(withSectionHidden(styled, true));
    expect(isSectionHidden(styled)).toBe(false);
    expect(isSectionHidden(hidden)).toBe(true);
    expect(hidden.style).toEqual({ marginTop: 4, hidden: true });
    const shown = withSectionHidden(hidden, false);
    expect(isSectionHidden(shown)).toBe(false);
    expect(shown.style).toEqual({ marginTop: 4 });
    expect(shown.breakpointStyles?.mobile).toEqual({ marginTop: 2 });
    expect(siteFiles(withSections(hidden)).find((f) => f.id.startsWith("page:"))!.hidden).toBe(true);
  });

  it("needs all three devices, and also shows a section hidden on its root element", () => {
    expect(isSectionHidden({ ...plain, style: { hidden: true } })).toBe(false);
    const root = { ...plain.componentTree![0]!, style: { hidden: true }, breakpointStyles: { tablet: { hidden: true }, mobile: { hidden: true } } };
    const instance = { ...plain, componentTree: [root] };
    expect(isSectionHidden(instance)).toBe(true);
    expect(isSectionHidden(withSectionHidden(instance, false))).toBe(false);
  });
});
