/** A theme's shared files in the Code Editor (ROADMAP F-148), on Tallaby Classic's own. */
import { describe, expect, it } from "vitest";
import { pageKindField, themeFileOf, type SectionInstance } from "@workspace/store-sections";
import { codeSectionNode } from "@workspace/store-sections/agent";
import { codeNodeFromFile } from "@workspace/store-sections/code-server";
import { classicConfig, themeFilesConfig } from "@workspace/store-sections/templates";
import { applyCodeValues, applyFile, codeNodeOfFile, draftWithChange, sectionFileId, siteFiles, snippetFileId, withoutSharedFiles, withSharedFiles, type SiteDraft } from "@workspace/lib/store-sites/site-files";
import { chromeCodeNode, readChromeFileValues, withOwnDesign } from "@workspace/store-sections/config";
import { FLAGSHIP_THEMES } from "../../../store-sections/src/templates/flagship";
import { selectionLabel } from "../lib/editor-selection.lib";
import { fakeHost } from "./fake-host.test-utils";
import { applyTemplate, freeFileName, ideFiles, templateFileId, themeFileNameFrom } from "./ide-paths.lib";
import { createIdeStore } from "./ide.store";
import { formatCode } from "./monaco/format.client";
import { previewTarget } from "./preview-target.lib";
import { fileSymbols } from "./quick-input.lib";
import { fileActions, siteTree } from "./site-tree.lib";
import { starterFile, starterSnippet } from "./starters.lib";

function themeDraft(config = themeFilesConfig("tallaby-classic", classicConfig())!): SiteDraft {
  return withSharedFiles({
    defaultLocale: "ar",
    designSystem: config.designSystem!,
    header: config.header ?? null,
    footer: config.footer ?? null,
    theme: config.theme,
    pages: config.pages.map((page) => ({ id: `p-${page.slug || "home"}`, slug: page.isHome ? "" : page.slug, isHome: Boolean(page.isHome), ...pageKindField(page.kind), content: page.content })),
    blocks: [],
  });
}
const draft = themeDraft();
const files = ideFiles(draft);
const file = (id: string) => files.find((f) => f.id === id)!;
const home = draft.pages.find((p) => p.isHome)!;
const fileOf = (section: SectionInstance) => themeFileOf(codeSectionNode(section.componentTree)!);
const list = (pageId = home.id) => JSON.parse(file(templateFileId(pageId)).text) as { sections: Record<string, unknown>[] };
const apply = (value: unknown, pageId = home.id) => applyTemplate(draft, pageId, JSON.stringify(value));

describe("the file list", () => {
  const folders = siteTree(draft, files);
  it("has the folders theme developers know, each shared section once", () => {
    expect(folders.map((f) => f.path)).toEqual(["assets", "config", "layout", "locales", "sections", "snippets", "templates"]);
    const names = folders.flatMap((f) => f.rows.map((row) => `${f.path}/${row.name}`));
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(expect.arrayContaining(["assets/theme.css", "config/settings_data.json", "config/settings_schema.json", "config/theme.json", "layout/theme.liquid", "locales/ar.default.json", "locales/en.json", "templates/customers/login.json", "templates/customers/account.json", "templates/index.json", "templates/product.json", "templates/cart.json", "templates/404.json"]));
  });
  it("lets a shared section or snippet be copied, renamed and deleted, never the header, the footer or the theme's fixed files", () => {
    for (const { rows } of folders)
      for (const row of rows) {
        if (/^(words|settings|css|layout)/.test(row.id) || row.id === "section:header" || row.id === "section:footer") expect(fileActions(row)).toEqual([]);
        else if (/^(section|snippet):/.test(row.id)) expect(fileActions(row)).toEqual(["duplicate", "rename", "delete"]);
      }
  });
  it("makes a file name of what is typed, and a free one for a copy", () => {
    expect(["Sale Badge.liquid", " _x_ ", "شارة", "a b"].map(themeFileNameFrom)).toEqual(["sale-badge", "x", "", "a-b"]);
    expect(freeFileName("price", { "price-copy": 1 })).toBe("price-copy-2");
    expect(freeFileName("price-copy", { "price-copy": 1 })).toBe("price-copy-2");
  });
});

describe("a page's list", () => {
  it("gives back the same page when nothing changed", () => {
    for (const page of draft.pages) expect(applyTemplate(draft, page.id, file(templateFileId(page.id)).text)).toEqual({ content: page.content });
  });
  it("adds, changes and removes a section drawn from a shared file", () => {
    const { sections } = list();
    const name = Object.keys(draft.theme!.sections)[0]!;
    const added = apply({ sections: [...sections, { id: "my-new", file: `${name}.liquid`, settings: {} }] });
    expect(added).toHaveProperty("content");
    const made = (added as { content: { sections: SectionInstance[] } }).content.sections.at(-1)!;
    expect([made.id, fileOf(made)]).toEqual(["my-new", name]);
    const removed = apply({ sections: sections.slice(1) }) as { content: { sections: SectionInstance[] } };
    expect(removed.content.sections).toHaveLength(sections.length - 1);
  });
  it("refuses an unknown file, a repeated id and an odd id", () => {
    const { sections } = list();
    for (const entry of [{ id: "x", file: "nope.liquid", settings: {} }, { ...sections[0] }, { id: "a b", file: sections[0]!.file, settings: {} }, { id: "x", file: "__proto__.liquid", settings: {} }])
      expect(apply({ sections: [...sections, entry] })).toHaveProperty("issues");
  });
});

describe("what each file previews", () => {
  const open = (id: string, text = file(id).text) => previewTarget(draft, { id, kind: file(id).kind, text });
  it("draws a shared section alone, with its unsaved text and the page's values", () => {
    const section = home.content.sections.find((s) => fileOf(s))!;
    const target = open(sectionFileId(fileOf(section)!), "<p>new</p>");
    expect([target.alone, target.page?.id, target.live?.file, target.live?.unsaved]).toEqual([true, home.id, "<p>new</p>", undefined]);
    expect(target.live?.settings).toEqual(codeSectionNode(section.componentTree)!.props.settings);
  });
  it("draws best sellers with the newest products when they are on their own, never on the page", () => {
    const live = open(sectionFileId("best-sellers")).live!;
    expect(Object.values(live.settings as Record<string, { source?: string }>).map((v) => v?.source)).toContain("newest");
    expect(JSON.stringify(live.settings)).not.toContain("best-sellers");
    expect(JSON.stringify(previewTarget(draft, null).sections)).toContain("best-sellers");
  });

  it("previews every section and snippet, on a page or not", () => {
    for (const name of Object.keys(draft.theme!.sections)) expect(open(sectionFileId(name)).live, name).not.toBeNull();
    for (const name of Object.keys(draft.theme!.snippets)) expect(open(snippetFileId(name), "x").live?.unsaved, name).toEqual({ snippet: { name, text: "x" } });
    const unused = { ...draft, pages: [{ ...home, content: { sections: [] } }] };
    const name = Object.keys(draft.theme!.snippets)[0]!;
    expect(previewTarget(unused, { id: snippetFileId(name), kind: "liquid", text: "x" }).live?.file).toContain(`{% render '${name}' %}`);
  });
  it("draws the page with an unsaved stylesheet, and sends nothing for the saved one", () => {
    expect(open("css", ".a{color:red}")).toMatchObject({ alone: false, live: { unsaved: { css: ".a{color:red}" } } });
    expect(open("css").live?.unsaved).toBeUndefined();
  });
  it("draws the page with unsaved settings and words, and says their problems at once", () => {
    expect(open("words:ar")).toMatchObject({ stale: false, issues: [] });
    expect(open("words:ar").live?.unsaved).toBeUndefined();
    expect(open("words:ar", '{"hello":"أهلا"}')).toMatchObject({ stale: false, alone: false, live: { unsaved: { words: { ar: { hello: "أهلا" } } } } });
    expect(open("settings-data", '{"card_title_lines":"1"}').live?.unsaved).toMatchObject({ settings: { schema: draft.theme!.settings.schema, values: { card_title_lines: "1" } } });
    const broken = open("settings-schema", "{}");
    expect(broken.stale).toBe(true);
    expect(broken.issues.length).toBeGreaterThan(0);
  });
});

it("a saved shared file changes on every page that draws it", async () => {
  const { host, adapter } = fakeHost(themeDraft());
  const id = sectionFileId(fileOf(home.content.sections.find((s) => fileOf(s))!)!);
  const text = siteFiles(host.draft).find((f) => f.id === id)!.text.replace(/<(section|div)/, "<!-- mine --><$1");
  const saved = await adapter.saveFile({ fileId: id, text, baseVersion: host.read.designVersion });
  expect(saved.success).toBe(true);
  const drawn = host.draft.pages.flatMap((p) => p.content.sections).filter((s) => sectionFileId(fileOf(s) ?? "") === id);
  expect(drawn.length).toBeGreaterThan(0);
  for (const section of drawn) expect(codeSectionNode(section.componentTree)!.props.source).toContain("mine");
});

it("knows CSS files", async () => {
  expect(fileSymbols(".a {\n  color: red;\n}\n.b > i {\n}\n", "css").map((s) => s.name)).toEqual([".a", ".b > i"]);
  expect(await formatCode(".a{color:red}", "css")).toBe(".a {\n  color: red;\n}\n");
});

it("a section of a shop page goes by its file's name, not as a custom section", () => {
  const section = draft.pages.find((p) => p.kind === "cart")!.content.sections[0]!;
  expect(selectionLabel(section, { target: "page", sectionId: section.id }, "en")).toEqual({ title: "Cart", kind: "section" });
  expect(selectionLabel(section, { target: "page", sectionId: section.id }, "ar")!.title).toBe("السلة");
});

describe("the theme's header and footer", () => {
  const paths = (of: SiteDraft) => Object.fromEntries(ideFiles(of).map((f) => [f.id, f.path]));
  const row = (of: SiteDraft, id: string) => siteTree(of, ideFiles(of)).flatMap((f) => f.rows).find((r) => r.id === id)!;

  it("are one Liquid file each, with a group file for what the seller set", () => {
    for (const part of ["header", "footer"] as const) {
      expect([paths(draft)[sectionFileId(part)], paths(draft)[part]]).toEqual([`sections/${part}.liquid`, `sections/${part}-group.json`]);
      expect([row(draft, part).part, fileActions(row(draft, part))]).toEqual([undefined, []]);
    }
  });

  it("the seller's own code keeps a file of its own beside the theme's", () => {
    const code = { id: "c", type: "code" as const, props: { source: "x" }, children: [] };
    const own = { ...draft, header: { id: "h", sectionId: "custom-section", version: 1, props: { codePart: true }, componentTree: [{ id: "r", type: "section" as const, props: {}, children: [code] }] } } as SiteDraft;
    expect(paths(own).header).toBe("sections/own-header.liquid");
    expect(row(own, "header").part?.state).toBe("code");
    expect(new Set(ideFiles(own).map((f) => f.path)).size).toBe(ideFiles(own).length);
  });

  it("the open file is drawn with the seller's draft of that part", () => {
    for (const from of [draft, { ...draft, header: withOwnDesign(draft.header!) }]) {
      const target = previewTarget(from, { id: sectionFileId("header"), kind: "liquid", text: "<p>new</p>" });
      expect([target.sections, target.footer, target.live?.nodeId, target.live?.file, target.live?.chrome?.part]).toEqual([[], null, "theme-header", "<p>new</p>", "header"]);
      expect(target.header).toEqual(draft.header);
    }
  });

  it("the file's settings are saved on the part, not into the theme's code", () => {
    expect(codeNodeOfFile(draft, "header")?.id).toBe("theme-header");
    const change = applyCodeValues(draft, "header", { settings: { line: false }, blocks: [] })!;
    const next = draftWithChange(draft, change, () => "n");
    expect(readChromeFileValues(next.header)).toEqual({ settings: { line: false }, blocks: [] });
    expect(next.header!.componentTree).toEqual(draft.header!.componentTree);
    expect(next.theme).toEqual(draft.theme);
  });

  it("the group file saves as it is, and shows in the page's preview", () => {
    const text = JSON.stringify({ ...JSON.parse(file("header").text), props: { ...draft.header!.props, account: false } });
    expect(applyFile(draft, "header", text)).toMatchObject({ success: true, change: { type: "chrome", part: "header" } });
    expect(previewTarget(draft, { id: "header", kind: "json", text }).header?.props.account).toBe(false);
  });
});

describe("a flagship theme's header and footer, which draw the theme's files themselves", () => {
  const base = FLAGSHIP_THEMES.find(({ theme }) => theme.key === "shoala")!.theme.config();
  const flagship = themeDraft(themeFilesConfig("shoala", base)!);
  const list = ideFiles(flagship);

  it("are one Liquid file each, with a group file for their values, as Classic's", () => {
    for (const part of ["header", "footer"] as const) {
      expect(list.filter((f) => f.id === sectionFileId(part) || f.id === part).map((f) => f.path).sort()).toEqual([`sections/${part}-group.json`, `sections/${part}.liquid`]);
      const row = siteTree(flagship, list).flatMap((f) => f.rows).find((r) => r.id === part)!;
      expect([row.part, fileActions(row)]).toEqual([undefined, []]);
      expect(list.find((f) => f.id === part)!.text).not.toContain("<header");
    }
  });

  it("show what is typed in their file", () => {
    const target = previewTarget(flagship, { id: sectionFileId("header"), kind: "liquid", text: "<p>new</p>" });
    expect([target.sections, target.footer, target.header, target.live?.file, target.live?.chrome]).toEqual([[], null, flagship.header, "<p>new</p>", undefined]);
    expect(target.live?.nodeId).toBe(chromeCodeNode(flagship.header)!.id);
  });

  it("save values on the part, and its group file as it is", () => {
    const node = codeNodeOfFile(flagship, "header")!;
    const change = applyCodeValues(flagship, "header", { settings: { ...(node.props.settings as object) }, blocks: [] })!;
    const next = draftWithChange(flagship, change, () => "n");
    expect(themeFileOf(chromeCodeNode(next.header)!)).toBe("header");
    expect(chromeCodeNode(next.header)!.props.blocks).toEqual([]);
    expect(next.theme).toEqual(flagship.theme);
    expect(applyFile(flagship, "header", list.find((f) => f.id === "header")!.text)).toMatchObject({ success: true });
  });
});

describe("the theme's shared files", () => {
  const start = () => {
    const { host, adapter } = fakeHost(structuredClone(draft));
    return { host, ide: createIdeStore({ site: host.site(), adapter, hasChanges: false }) };
  };
  it("are added, copied, renamed and deleted, with an undo", async () => {
    const { host, ide } = start();
    expect(await ide.actions.addThemeFile("snippet", "badge", "<b>new</b>")).toMatchObject({ ok: true });
    expect(ide.getState().tabs.active).toBe("snippet:badge");
    await ide.actions.duplicateThemeFile({ type: "snippet", name: "badge" });
    expect(host.draft.theme!.snippets["badge-copy"]).toBe("<b>new</b>");
    // What is typed in the file goes along to the new name.
    ide.open("snippet:badge");
    ide.setText("snippet:badge", "<b>typed</b>");
    await ide.actions.renameThemeFile({ type: "snippet", name: "badge" }, "sale");
    expect(host.draft.theme!.snippets).toMatchObject({ sale: "<b>typed</b>" });
    expect(host.draft.theme!.snippets).not.toHaveProperty("badge");
    expect(ide.getState().tabs.open).not.toContain("snippet:badge");
    const removed = await ide.actions.removeThemeFile({ type: "snippet", name: "sale" });
    expect(host.draft.theme!.snippets).not.toHaveProperty("sale");
    if (removed.ok) await removed.undo!();
    expect(host.draft.theme!.snippets.sale).toBe("<b>typed</b>");
  });
  it("a draft sent without the shared code is whole again in the editor, and half the size", async () => {
    const sent = withoutSharedFiles(draft);
    expect(JSON.stringify(sent).length).toBeLessThan(JSON.stringify(draft).length * 0.6);
    const { host, adapter } = fakeHost(structuredClone(draft));
    const ide = createIdeStore({ site: { ...host.site(), draft: sent }, adapter: { ...adapter, load: async () => ({ success: true, data: { ...host.site(), draft: withoutSharedFiles(host.draft) } }) } });
    expect(ide.getState().site.draft).toEqual(draft);
    expect(ide.getState().files).toEqual(files);
    await ide.actions.addThemeFile("snippet", "badge", "x");
    expect(ide.getState().site.draft).toEqual(withSharedFiles(host.draft));
  });
  it("starters pass every check of a save", () => {
    const theme = { ...draft.theme!, sections: { ...draft.theme!.sections, fresh: { source: "", schema: {} } }, snippets: { ...draft.theme!.snippets, fresh: "" } };
    for (const [id, text] of [["section:fresh", starterFile()], ["snippet:fresh", starterSnippet("fresh")]] as const) expect(applyFile({ ...draft, theme }, id, text, { codeFromFile: codeNodeFromFile })).toMatchObject({ success: true });
  });
});
