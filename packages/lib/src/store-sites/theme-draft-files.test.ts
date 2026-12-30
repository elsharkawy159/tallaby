import { describe, expect, it } from "vitest";
import { contentWithoutThemeFiles, themeFileOf, validatePageContent, type SectionInstance, type ThemeFiles } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { CODE_SERVER_CHECKS, codeNodeFromFile } from "@workspace/store-sections/code-server";
import { storeSectionRegistry } from "@workspace/store-sections/render";
import { classicConfig, themeFilesConfig } from "@workspace/store-sections/templates";
import { applyCodeValues, applyFile, codeNodeOfFile, draftWithChange, fileVersion, pageFileId, parseFileId, siteFiles, siteVersions, themeIssues, isSectionHidden, withSectionHidden, withSharedFiles, type SiteDraft } from "./site-files.lib";
import { packagePaths, planThemeImport, themePackageFiles, type ImportTarget, type PackageDraft } from "./theme-package.lib";
import { chromeWithCode, sameChromeCode } from "./blocks.lib";
import { FLAGSHIP_THEMES } from "../../../store-sections/src/templates/flagship";
import { chromeCodeNode } from "@workspace/store-sections/config";
import { fromThemeFolders, templateFileName } from "./theme-folders.lib";

/** Tallaby Classic on theme files (ROADMAP F-148) as the Code Editor's files and as a ZIP. */
let made = 0;
const makeId = () => `n-t${++made}`;
const options = { codeFromFile: codeNodeFromFile };

function classic(config = themeFilesConfig("tallaby-classic", classicConfig())!): PackageDraft {
  return withSharedFiles({
    defaultLocale: "ar" as const,
    designSystem: config.designSystem,
    header: config.header ?? null,
    footer: config.footer ?? null,
    pages: config.pages.map(({ slug, isHome, kind, names, showInNav, content }, index) => ({ id: `${String(index).padStart(8, "0")}-1111-4111-8111-111111111111`, slug, isHome, ...(kind && { kind }), name: names ?? {}, showInNav: showInNav ?? true, content })),
    blocks: [],
    // As a save stores them: the checker writes an empty list of blocks.
    theme: { ...config.theme!, sections: Object.fromEntries(Object.entries(config.theme!.sections).map(([name, file]) => [name, { ...file, schema: { blocks: [], ...file.schema } }])) },
  });
}
const draft = classic();
const byId = new Map(siteFiles(draft).map((file) => [file.id, file]));
const text = (id: string) => byId.get(id)!.text;
const pageOf = (from: SiteDraft, kind: string) => from.pages.find((page) => page.kind === kind)!;
const codeOf = (section: SectionInstance) => codeSectionNode(section.componentTree)!;
const change = (id: string, next: string, from: SiteDraft = draft) => {
  const applied = applyFile(from, id, next, options);
  if (!applied.success) throw new Error(JSON.stringify(applied));
  return applied.change;
};

describe("shared theme files in the Code Editor", () => {
  it("lists each shared file once, however many pages draw it", () => {
    const paths = [...byId.values()].map((file) => file.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(paths).toEqual(expect.arrayContaining(["config/settings_schema.json", "config/settings_data.json", "locales/ar.json", "locales/en.json", "assets/theme.css", "layout/theme.liquid", "sections/main-product.liquid", "snippets/price.liquid"]));
    for (const file of byId.values()) expect(parseFileId(file.id)).not.toBeNull();
  });

  it("writes every file back as it was", () => {
    for (const file of byId.values()) {
      const applied = applyFile(draft, file.id, file.text, options);
      if (!applied.success) throw new Error(`${file.path}: ${JSON.stringify(applied)}`);
      expect(draftWithChange(draft, applied.change, makeId), file.path).toEqual(draft);
    }
  });

  it("a page's section that draws a shared file holds only its values", () => {
    const home = draft.pages.find((page) => page.isHome)!;
    const section = home.content.sections.find((own) => codeSectionNode(own.componentTree) && themeFileOf(codeOf(own)))!;
    const file = byId.get(pageFileId(home.id, section.id))!;
    expect(file.kind).toBe("json");
    expect(file.text).not.toContain("{%");
    // Its fields can still be filled in, and the code stays the file's.
    const node = codeNodeOfFile(draft, file.id)!;
    const saved = applyCodeValues(draft, file.id, { settings: node.props.settings, blocks: [] })!;
    if (saved.type !== "page") throw new Error("page");
    expect(codeOf(saved.content.sections.find((own) => own.id === section.id)!).props).toMatchObject({ file: node.props.file, blocks: [] });
  });

  it("one change to a file is a change on every page that draws it", () => {
    const next = draftWithChange(draft, change("section:main-collection", text("section:main-collection").replace(/^/, "<!-- new -->\n")), makeId);
    for (const kind of ["collection", "search"]) expect(String(codeOf(pageOf(next, kind).content.sections[0]!).props.source)).toContain("<!-- new -->");
    expect(contentWithoutThemeFiles(pageOf(next, "search").content)).toEqual(contentWithoutThemeFiles(pageOf(draft, "search").content));
  });

  it("shares the design system's version", () => {
    const versions = siteVersions(draft, { pages: {}, chromeVersion: 3, designVersion: 7 });
    for (const id of ["theme", "section:main-cart", "snippet:price", "settings-schema", "words:ar", "css"]) expect(fileVersion(id, versions)).toBe(7);
  });

  it("says what is wrong, and where", () => {
    const bad = (id: string, next: string, from: SiteDraft = draft) => applyFile(from, id, next, options);
    expect(bad("settings-schema", "{}")).toMatchObject({ error: "invalid_content", issues: [{ code: "json_not_list" }] });
    expect(bad("settings-data", "[]")).toMatchObject({ error: "invalid_content", issues: [{ code: "json_not_object" }] });
    expect(bad("words:ar", '{\n  "Bad Key": "x"\n}')).toMatchObject({ error: "invalid_content" });
    expect(bad("section:main-cart", "<p>\n{% if %}</p>")).toMatchObject({ error: "invalid_content", issues: [{ line: 2 }] });
    expect(bad("section:main-cart", "{% render 'nothing' %}")).toMatchObject({ error: "invalid_content" });
    expect(bad("section:gone", "x")).toEqual({ success: false, error: "not_found" });
    expect(bad("snippet:price", "x", { ...draft, theme: null })).toEqual({ success: false, error: "not_found" });
    expect(parseFileId("section:../x")).toBeNull();
    const issue = { code: "invalid_code" as const, detail: "liquid_syntax", path: ["theme", "snippets", "price"], message: "m", line: 4, column: 2 };
    expect(themeIssues("snippet:price", "", [issue])).toMatchObject([{ code: "liquid_syntax", line: 4, column: 2 }]);
    expect(themeIssues("snippet:card", "", [issue])).toMatchObject([{ params: { path: "snippets.price" } }]);
    expect(themeIssues("snippet:card", "", [issue])[0]).not.toHaveProperty("line");
  });
});

describe("a ZIP of a theme with shared files", () => {
  const validate = (content: unknown, theme?: ThemeFiles) => validatePageContent(content, { allowedSections: storeSectionRegistry.allowedSections(), serverChecks: CODE_SERVER_CHECKS, ...(theme && { theme }) });
  const target = (over: Partial<ImportTarget> = {}): ImportTarget => ({ defaultLocale: "ar", header: null, footer: null, templatePages: true, pages: [{ id: "h", slug: "", isHome: true, content: { sections: [] } }], ...over });
  const plan = (files: Record<string, string>, into = target()) => planThemeImport(new Map(Object.entries(files)), into, { ...options, makeId, validate });
  const packed = themePackageFiles(draft);

  /** Without the elements' ids, which are new, and phone spacing that repeats the usual one. */
  const drawn = (content: unknown) =>
    JSON.parse(JSON.stringify(content, (key, value) => (key === "breakpointStyles" && JSON.stringify(value) === '{"mobile":{"paddingTop":0,"paddingBottom":0}}' ? undefined : value && typeof value === "object" && "children" in value ? { ...value, id: "" } : value)));

  it("goes back in as it was, into a store that never had one", async () => {
    const { writes, summary } = await plan(packed);
    expect(summary.problems).toEqual([]);
    expect(writes.theme).toEqual(draft.theme);
    // As a save stores it: with every setting's default filled in.
    const saved = (content: unknown) => {
      const result = validate(content, draft.theme!);
      return result.success ? contentWithoutThemeFiles(result.data) : result.issues;
    };
    for (const page of draft.pages) expect([writes.pages.find((own) => (page.isHome ? own.targetId === "h" : own.slug === page.slug))?.content].map(drawn)).toEqual([saved(page.content)].map(drawn));
    expect(writes.pages.map((page) => page.kind).filter((kind) => kind !== "page").sort()).toEqual(["account", "article", "blog", "cart", "collection", "list-collections", "login", "not-found", "product", "search"]);
  });

  it("has the Code Editor's folders", () => {
    const paths = Object.keys(packed);
    expect(paths).toEqual(expect.arrayContaining(["layout/theme.liquid", "config/theme.json", "locales/ar.default.json", "locales/en.json", "sections/header-group.json", "templates/index.json", "templates/product.json", "templates/404.json", "templates/list-collections.json", "templates/customers/login.json", "templates/customers/account.json"]));
    expect(paths.filter((path) => /^(pages|parts|theme)\//.test(path))).toEqual([]);
    for (const page of draft.pages.filter((own) => own.content.sections.every((section) => themeFileOf(codeOf(section))))) {
      const list = JSON.parse(packed[`templates/${templateFileName(page)}.json`]!) as { sections: { file: string; section?: unknown }[] };
      // Nothing but the file and its values: a list a person can read.
      expect(list.sections.filter((entry) => entry.section)).toEqual([]);
      expect(list.sections.map((entry) => entry.file)).toEqual(page.content.sections.map((section) => `${themeFileOf(codeOf(section))}.liquid`));
    }
  });

  it("of a flagship brings back its header and footer, which name their files", async () => {
    const flagship = classic(themeFilesConfig("shoala", FLAGSHIP_THEMES.find(({ theme }) => theme.key === "shoala")!.theme.config())!);
    const zip = themePackageFiles(flagship);
    expect(Object.keys(zip)).toEqual(expect.arrayContaining(["sections/header.liquid", "sections/header-group.json", "sections/footer.liquid", "sections/footer-group.json"]));
    const { writes, summary } = await plan(zip);
    expect(summary.problems).toEqual([]);
    expect(writes.theme).toEqual(flagship.theme);
    for (const part of ["header", "footer"] as const) {
      const [now, old] = [chromeCodeNode(writes[part])!.props, chromeCodeNode(flagship[part])!.props];
      expect(now).toMatchObject({ file: part, settings: old.settings });
      expect(now).not.toHaveProperty("source");
      expect(sameChromeCode(writes[part]!, flagship[part]!)).toBe(true);
      expect(sameChromeCode(writes[part]!, chromeWithCode(part, null, { apiVersion: 1, source: "<p>mine</p>", schema: {}, settings: {}, blocks: [] } as never, makeId))).toBe(false);
    }
  });

  it("still opens as it was packed before, with pages/ and parts/", async () => {
    const before = Object.fromEntries(fromThemeFolders(new Map(Object.entries(packed))).files);
    expect(Object.keys(before)).toEqual(expect.arrayContaining(["parts/header.json", "theme/theme.json", "locales/ar.json"]));
    const [old, now] = [await plan(before), await plan(packed)];
    expect(old.summary.problems).toEqual([]);
    const bare = (pages: typeof old.writes.pages) => pages.map(({ content, slug, kind }) => ({ kind, slug, files: content.sections.map((section) => codeOf(section).props) }));
    expect(bare(old.writes.pages)).toEqual(bare(now.writes.pages));
    expect(old.writes.theme).toEqual(now.writes.theme);
  });

  it("names a problem by the ZIP's own file", async () => {
    const list = JSON.parse(packed["templates/cart.json"]!) as { sections: Record<string, unknown>[] };
    list.sections[0]!.file = "gone.liquid";
    expect((await plan({ ...packed, "templates/cart.json": JSON.stringify(list) })).summary.problems).toMatchObject([{ path: "templates/cart.json" }]);
    expect((await plan({ ...packed, "templates/cart.json": "{" })).summary.problems).toMatchObject([{ path: "templates/cart.json" }]);
    const skipped = (await plan({ ...packed, "templates/nothing.json": "{}", "assets/app.js": "x" })).summary.skipped.map((file) => file.path);
    expect(skipped.every((path) => !path.startsWith("pages/"))).toBe(true);
  });

  it("keeps a hidden section hidden, and one with its own spacing as it was", async () => {
    const home = draft.pages.find((page) => page.isHome)!;
    const shared = home.content.sections.findIndex((section) => themeFileOf(codeOf(section)));
    const sections = home.content.sections.map((section, i) => (i === shared ? { ...withSectionHidden(section, true) } : section));
    const root = structuredClone(sections[shared]!);
    root.componentTree![0]!.style = { ...root.componentTree![0]!.style, paddingTop: 24 };
    for (const section of [sections[shared]!, root]) {
      const next = { ...draft, pages: draft.pages.map((page) => (page === home ? { ...page, content: { ...page.content, sections: sections.map((own, i) => (i === shared ? section : own)) } } : page)) };
      const { writes, summary } = await plan(themePackageFiles(next));
      expect(summary.problems).toEqual([]);
      const back = writes.pages.find((page) => page.targetId === "h")!.content.sections[shared]!;
      expect(isSectionHidden(back)).toBe(true);
      expect(back.componentTree![0]!.style?.paddingTop).toEqual(section.componentTree![0]!.style?.paddingTop);
    }
  });

  it("is refused by a store that can't use shared files, and when a file is missing or broken", async () => {
    expect((await plan(packed, target({ templatePages: false }))).summary.problems.map((p) => p.issues[0]!.code)).toContain("zip_shared_files");
    const { "sections/main-cart.liquid": _cart, ...without } = packed;
    expect((await plan(without)).summary.problems).toMatchObject([{ issues: [{ code: "zip_missing_file" }] }]);
    const broken = await plan({ ...packed, "snippets/price.liquid": "{% if %}" });
    expect(broken.summary.problems).toContainEqual(expect.objectContaining({ path: "snippets/price.liquid" }));
    expect(broken.writes.theme).toBeUndefined();
  });

  it("keeps the store's other files, and finds the folders inside one around everything", async () => {
    const { writes } = await plan({ "snippets/price.liquid": "<b>{{ product.price | money }}</b>" }, target({ theme: draft.theme }));
    expect(writes.theme!.sections).toEqual(draft.theme!.sections);
    expect(writes.theme!.snippets.price).toContain("<b>");
    expect([...packagePaths(["my/sections/a.liquid", "my/assets/theme.css"]).values()]).toEqual(["sections/a.liquid", "assets/theme.css"]);
  });
});
