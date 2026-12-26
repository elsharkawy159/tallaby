import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { CODE_TEMPLATES, MAX_PAGE_CODE_BYTES, validatePageContent, type PageContent } from "@workspace/store-sections";
import { CODE_SERVER_CHECKS, codeNodeFromFile } from "@workspace/store-sections/code-server";
import { storeSectionRegistry } from "@workspace/store-sections/render";
import { chromeWithCode, codeSection, findCodeCard, productLists, replaceCards } from "./blocks.lib";
import { packageFileUse, packagePaths, planThemeImport, themePackageFiles, type ImportTarget, type PackageDraft } from "./theme-package.lib";
import { MAX_THEME_ZIP_BYTES } from "./site-files.lib";
import { MAX_THEME_FILES, MAX_THEME_TEXT_BYTES, readThemeZip } from "./theme-package.server";

let made = 0;
const makeId = () => `n-t${++made}`;
const options = {
  makeId,
  codeFromFile: codeNodeFromFile,
  validate: (content: unknown) => validatePageContent(content, { allowedSections: storeSectionRegistry.allowedSections(), serverChecks: CODE_SERVER_CHECKS }),
};
const checked = (content: unknown): PageContent => {
  const result = options.validate(content);
  if (!result.success) throw new Error(JSON.stringify(result.issues.slice(0, 3)));
  return result.data;
};
const HOME = "11111111-1111-4111-8111-111111111111";
const ABOUT = "22222222-2222-4222-8222-222222222222";
const empty = (): ImportTarget => ({
  defaultLocale: "ar",
  header: null,
  footer: null,
  pages: [{ id: HOME, slug: "home", isHome: true, content: { sections: [] } }],
});
const files = (record: Record<string, string>) => new Map(Object.entries(record));
const plan = (record: Record<string, string>, target = empty()) => planThemeImport(files(record), target, options);
const codes = (result: Awaited<ReturnType<typeof plan>>) => result.summary.problems.map((p) => [p.path, ...p.issues.map((i) => i.code)]);

const HERO = `<h1>{{ section.settings.title }}</h1>
{% stylesheet %}h1 { color: red; }{% endstylesheet %}
{% schema %}{ "name": "Hero", "settings": [{ "type": "text", "id": "title", "label": "Title", "default": "Hi" }] }{% endschema %}`;

function draftOf(key: string): PackageDraft {
  const config = CODE_TEMPLATES.find((t) => t.key === key)!.config();
  const chrome = (part: typeof config.header) => (part ? checked({ sections: [part] }).sections[0]! : null);
  return {
    defaultLocale: "ar",
    designSystem: config.designSystem,
    header: chrome(config.header),
    footer: chrome(config.footer),
    pages: config.pages.map((page, index) => ({
      id: `${String(index).padStart(8, "0")}-1111-4111-8111-111111111111`,
      slug: page.slug,
      isHome: page.isHome,
      ...(page.kind === "product" && { kind: "product" as const }),
      name: { ar: "صفحة", en: "Page" },
      showInNav: page.kind !== "product",
      content: checked(page.content),
    })),
    blocks: [],
  };
}

describe("a theme package", () => {
  // Every published theme: what a developer downloads goes back in exactly as it was.
  it.each(CODE_TEMPLATES.map((t) => t.key))("round trips %s", async (key) => {
    const draft = draftOf(key);
    const target: ImportTarget = { defaultLocale: "ar", header: null, footer: null, pages: draft.pages.map((page) => ({ ...page, content: { sections: [] } })) };
    const packed = themePackageFiles(draft);
    const zip = zipSync(Object.fromEntries(Object.entries(packed).map(([path, text]) => [path, new TextEncoder().encode(text)])));
    expect(zip.length).toBeLessThan(MAX_THEME_ZIP_BYTES / 2);
    const read = readThemeZip(zip);
    expect(read).toEqual({ success: true, data: { files: files(packed), skipped: [], problems: [] } });
    const { writes, summary } = await planThemeImport(files(packed), target, options);
    expect(summary.problems).toEqual([]);
    expect(writes.designSystem).toEqual(draft.designSystem);
    for (const part of ["header", "footer"] as const) expect(writes[part] && { ...writes[part], id: "" }).toEqual(draft[part] ? { ...draft[part], id: "" } : undefined);
    const filled = draft.pages.filter((page) => page.content.sections.length);
    expect(writes.pages.map((page) => page.targetId).sort()).toEqual(filled.map((page) => page.id).sort());
    for (const page of filled) expect(writes.pages.find((w) => w.targetId === page.id)!.content).toEqual(page.content);
  });

  it("keeps settings, blocks, order and the code header of code sections", async () => {
    const props = { ...codeNodeFromFile(HERO, { settings: { title: { ar: "أهلا", en: "Hello" } } }).props };
    const second = codeSection(props, makeId);
    const draft: PackageDraft = {
      ...draftOf(CODE_TEMPLATES[0]!.key),
      header: chromeWithCode("header", null, props, makeId),
      pages: [{ id: HOME, slug: "home", isHome: true, name: { en: "Home" }, showInNav: true, content: checked({ sections: [codeSection(props, makeId), second] }) }],
    };
    const packed = themePackageFiles(draft);
    expect(Object.keys(packed)).toEqual(expect.arrayContaining(["pages/home/hero.liquid", "pages/home/hero-2.liquid", "parts/header.liquid", "parts/_parts.json"]));
    const { writes, summary } = await plan(packed);
    expect(summary.problems).toEqual([]);
    expect(writes.pages[0]!.content).toEqual(draft.pages[0]!.content);
    expect(writes.header!.props).toEqual(draft.header!.props);
  });
});

describe("a package made by hand", () => {
  it("takes folders of .liquid files with no lists, in name order", async () => {
    const { writes, summary } = await plan({ "pages/home/02-b.liquid": "<p>b</p>", "pages/home/01-a.liquid": HERO, "pages/size-guide/table.liquid": "<p>t</p>", "parts/footer.liquid": "<p>f</p>" });
    expect(summary.problems).toEqual([]);
    expect(summary.pages).toEqual([
      { slug: "home", name: { ar: "home" }, isHome: true, isNew: false, sections: 2 },
      { slug: "size-guide", name: { ar: "size-guide" }, isHome: false, isNew: true, sections: 1 },
    ]);
    expect(writes.pages[0]!.content.sections.map((s) => String(s.componentTree![0]!.children[0]!.props.source).slice(0, 4))).toEqual(["<h1>", "<p>b"]);
    expect(writes.footer?.props.codePart).toBe(true);
    expect(writes.header).toBeUndefined();
    expect(writes.designSystem).toBeUndefined();
  });

  it("gives a copied section file its own ids", async () => {
    const draft = draftOf(CODE_TEMPLATES[0]!.key);
    const packed = themePackageFiles(draft);
    const list = Object.keys(packed).find((p) => p === "pages/home/_page.json")!;
    const page = JSON.parse(packed[list]!);
    const first = page.sections[0];
    packed[`pages/home/copy.${first.file.split(".").pop()}`] = packed[`pages/home/${first.file}`]!;
    page.sections.push({ ...first, file: `copy.${first.file.split(".").pop()}` });
    packed[list] = JSON.stringify(page);
    const { writes, summary } = await plan(packed);
    expect(summary.problems).toEqual([]);
    const sections = writes.pages.find((p) => p.targetId === HOME)!.content.sections;
    const ids = sections.flatMap((s) => [s.id, ...(s.componentTree ?? []).map((n) => n.id)]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("refuses code the Code Editor refuses, with the file and line", async () => {
    const result = await plan({ "pages/home/a.liquid": "<p>ok</p>\n<script>alert(1)</script>", "pages/home/b.liquid": '<a href="javascript:alert(1)" onclick="x()">x</a>', "theme/theme.json": "{ nope" });
    expect(result.summary.problems.map((p) => p.path).sort()).toEqual(["pages/home/a.liquid", "pages/home/b.liquid", "theme/theme.json"]);
    expect(result.summary.problems.find((p) => p.path === "pages/home/a.liquid")!.issues[0]!.line).toBe(2);
  });

  it("checks code hidden in a list's section or a Drag & Drop file too", async () => {
    const evil = { type: "code", id: "c", props: { source: "<script>1</script>", css: "", schema: {}, settings: {}, blocks: [] }, children: [] };
    const tree = { sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children: [evil, { ...evil, id: "d" }] }] };
    expect((await plan({ "pages/home/a.json": JSON.stringify(tree) })).summary.problems).toHaveLength(1);
    const list = JSON.stringify({ sections: [{ file: "a.liquid", section: tree }] });
    // The list's section holds no single code element: the file gets a plain section of its own.
    const { writes, summary } = await plan({ "pages/home/a.liquid": "<p>a</p>", "pages/home/_page.json": list });
    expect(summary.problems).toEqual([]);
    expect(JSON.stringify(writes.pages)).not.toContain("script");
  });

  it("names what it can't do", async () => {
    const page = (slug: string) => JSON.stringify({ slug, sections: [{ file: "gone.liquid" }] });
    expect(codes(await plan({ "pages/x/_page.json": page("cart") }))).toEqual([["pages/x/_page.json", "zip_bad_slug"]]);
    expect(codes(await plan({ "pages/x/_page.json": page("home") }))).toEqual([["pages/x/_page.json", "zip_bad_slug"]]);
    expect(codes(await plan({ "pages/x/_page.json": page("offers") }))).toEqual([["pages/x/_page.json", "zip_missing_file"]]);
    expect(codes(await plan({ "pages/x/a.liquid": "a", "pages/x/_page.json": '{"slug":"y"}', "pages/y/a.liquid": "a" }))).toEqual([["pages/y/_page.json", "zip_same_page"]]);
    expect(codes(await plan({ "parts/header.liquid": "a", "parts/header.json": "{}" }))).toEqual([["parts/header.liquid", "zip_two_files"]]);
    const many = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`pages/p${i}/a.liquid`, "a"]));
    expect(codes(await plan(many))).toEqual([["tallaby.json", "zip_too_many_pages"]]);
    const big = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`pages/home/s${i}.liquid`, `<p>${"x".repeat(60_000)}</p>`]));
    expect(8 * 60_000).toBeGreaterThan(MAX_PAGE_CODE_BYTES);
    expect((await plan(big)).summary.problems.length).toBeGreaterThan(0);
  });

  it("puts the product card in every list of the store, and says when there is none", async () => {
    const withLists = draftOf("kasr");
    expect(withLists.pages.some((page) => productLists(page.content).length)).toBe(true);
    const card = { "parts/product-card.liquid": "<b>{{ product.title }}</b>" };
    expect((await plan(card)).summary).toMatchObject({ card: false, skipped: [{ path: "parts/product-card.liquid", reason: "noProductLists" }] });
    const { writes, summary } = await plan(card, { ...empty(), pages: withLists.pages });
    expect(summary).toMatchObject({ card: true, problems: [], pages: [] });
    expect(String(findCodeCard(writes.pages).node?.props.source)).toContain("product.title");
    expect(replaceCards(writes.pages[0]!.content, findCodeCard(writes.pages).node!.props, makeId).content).toEqual(writes.pages[0]!.content);
  });

  it("moves texts to the store's first language", async () => {
    const draft = draftOf(CODE_TEMPLATES[0]!.key);
    const { writes, summary } = await plan(themePackageFiles(draft), { ...empty(), defaultLocale: "en" });
    expect(summary.problems).toEqual([]);
    expect(writes.pages.length).toBeGreaterThan(0);
  });
});

describe("the names in a ZIP", () => {
  it("drops one folder around everything, and Windows' backslashes", () => {
    expect([...packagePaths(["my-theme/", "my-theme/tallaby.json", "my-theme/pages/home/a.liquid", "__MACOSX/my-theme/._a"]).values()]).toEqual(["tallaby.json", "pages/home/a.liquid", "__MACOSX/my-theme/._a"]);
    expect([...packagePaths(["pages\\home\\a.liquid"]).values()]).toEqual(["pages/home/a.liquid"]);
    expect([...packagePaths(["pages/home/a.liquid"]).values()]).toEqual(["pages/home/a.liquid"]);
  });
  it("uses only the package's own files", () => {
    for (const path of ["tallaby.json", "theme/theme.json", "parts/header.liquid", "pages/home/_page.json", "pages/size-guide/a.b.json"]) expect(packageFileUse(path)).toBe("used");
    for (const path of ["../pages/home/a.liquid", "pages/../a.liquid", "pages/home/x/../a.liquid", "/etc/a.json", "pages/home/deep/a.liquid", "blocks/a.liquid", "style.css"]) expect(packageFileUse(path)).toBe("other");
    expect(packageFileUse("script.js")).toBe("script");
    expect(packageFileUse("assets/a.png")).toBe("media");
    for (const path of ["__MACOSX/a", ".DS_Store", ".git/config", "README.md"]) expect(packageFileUse(path)).toBe("silent");
  });
});

describe("reading a ZIP", () => {
  const bytes = (text: string) => new TextEncoder().encode(text);
  const zip = (record: Record<string, string | Uint8Array>) => zipSync(Object.fromEntries(Object.entries(record).map(([k, v]) => [k, typeof v === "string" ? bytes(v) : v])));

  it("reads texts and names the rest", () => {
    const read = readThemeZip(zip({ "t/pages/home/a.liquid": "<p>مرحبا</p>", "t/script.js": "x", "t/assets/a.png": new Uint8Array(20), "t/README.md": "hi" }));
    expect(read).toEqual({
      success: true,
      data: { files: new Map([["pages/home/a.liquid", "<p>مرحبا</p>"]]), skipped: [{ path: "script.js", reason: "script" }, { path: "assets/a.png", reason: "media" }], problems: [] },
    });
  });
  it("refuses what isn't a ZIP, a cut one, and one over a limit", { timeout: 30_000 }, () => {
    const invalid = { success: false, error: "zip_invalid" };
    const tooBig = { success: false, error: "zip_too_big" };
    expect(readThemeZip(bytes("hello"))).toEqual(invalid);
    expect(readThemeZip(new Uint8Array())).toEqual(invalid);
    const good = zip({ "pages/home/a.liquid": Array.from({ length: 4000 }, (_, i) => i * 7919).join() });
    expect(readThemeZip(good.subarray(0, 2000))).toEqual(invalid);
    expect(readThemeZip(new Uint8Array(MAX_THEME_ZIP_BYTES + 1))).toEqual(tooBig);
    // A small ZIP that unpacks to far more than it may.
    const bomb = zip({ "pages/home/a.liquid": new Uint8Array(50 * 1024 * 1024) });
    expect(bomb.length).toBeLessThan(MAX_THEME_ZIP_BYTES);
    expect(readThemeZip(bomb)).toEqual(tooBig);
    const half = "x".repeat(400 * 1024);
    expect(8 * half.length).toBeGreaterThan(MAX_THEME_TEXT_BYTES);
    expect(readThemeZip(zip(Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`pages/home/${i}.liquid`, half]))))).toEqual(tooBig);
    expect(readThemeZip(zip(Object.fromEntries(Array.from({ length: MAX_THEME_FILES + 1 }, (_, i) => [`pages/home/${i}.liquid`, "a"]))))).toEqual(tooBig);
    expect(readThemeZip(zip({ "pages/home/a.liquid": "a", "pages\\home\\a.liquid": "b" }))).toEqual(invalid);
  });
  it("says which file isn't text", () => {
    const read = readThemeZip(zip({ "pages/home/a.liquid": new Uint8Array([0xff, 0xfe, 0x41]), "pages/home/b.json": '{"a":"\\u0000"}' }));
    expect(read.success && read.data.problems.map((p) => [p.path, p.issues[0]!.code])).toEqual([["pages/home/a.liquid", "zip_not_text"], ["pages/home/b.json", "zip_not_text"]]);
  });
});
