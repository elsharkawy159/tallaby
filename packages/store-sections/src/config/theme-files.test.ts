import { describe, expect, it } from "vitest";
import { CODE_SERVER_CHECKS } from "../code/code-node.server";
import { classicConfig } from "../templates/classic";
import type { ComponentNode, SectionInstance, SiteConfig } from "./schema";
import { withThemeFiles, withoutThemeFiles, type ThemeFiles } from "./theme-files";
import { validatePageContent, validateSiteConfig } from "./validate";

const SCHEMA = { name: "Main cart", settings: [{ type: "text", id: "title", label: "Title" }], blocks: [] };
const theme = (over: Partial<ThemeFiles> = {}): ThemeFiles => ({
  version: 1,
  sections: { "main-cart": { source: "<h1>{{ section.settings.title }}</h1>{% render 'line' %}{% store_element 'cart' %}", css: "h1 { color: red }", schema: SCHEMA } },
  snippets: { line: "<hr>" },
  settings: { schema: [], values: {} },
  words: { ar: {}, en: {} },
  css: "",
  ...over,
});
const node = (file: string, props: Record<string, unknown> = {}): ComponentNode => ({ id: "n1", type: "code", props: { apiVersion: 1, file, settings: { title: { ar: "السلة", en: "Cart" } }, blocks: [], ...props }, children: [] });
const section = (tree: ComponentNode): SectionInstance => ({ id: "s1", sectionId: "custom-section", version: 1, props: {}, componentTree: [tree] });
const site = (files: ThemeFiles | undefined, tree = node("main-cart")) => ({
  schemaVersion: 1,
  pages: [
    { slug: "home", isHome: true, name: "Home", content: { sections: [] } },
    { slug: "template-cart", kind: "cart", name: "Cart", content: { sections: [section(tree)] } },
  ],
  ...(files && { theme: files }),
});
const check = (raw: unknown) => validateSiteConfig(raw, { serverChecks: CODE_SERVER_CHECKS });
const propsOf = (config: SiteConfig, page = 1) => config.pages[page]!.content.sections[0]!.componentTree![0]!.props;
const problems = (raw: unknown) => {
  const result = check(raw);
  return result.success ? [] : result.issues.map((issue) => `${issue.path.join(".")} ${issue.detail ?? issue.code}`);
};

describe("theme files", () => {
  it("are stored once: a page keeps the file's name and its own values", () => {
    const result = check(site(theme()));
    if (!result.success) throw new Error(JSON.stringify(result.issues));
    expect(propsOf(result.data)).toEqual({ apiVersion: 1, file: "main-cart", settings: { title: { ar: "السلة", en: "Cart" } }, blocks: [] });
    const full = withThemeFiles(result.data);
    expect(propsOf(full)).toMatchObject({ source: theme().sections["main-cart"]!.source, css: "h1 { color: red }", schema: { name: "Main cart" } });
    expect(withoutThemeFiles(full)).toEqual(result.data);
  });

  it("never trust code a page sends for a file", () => {
    const result = check(site(theme(), node("main-cart", { source: "<b>mine</b>", schema: {} })));
    if (!result.success) throw new Error("invalid");
    expect(JSON.stringify(result.data.pages)).not.toContain("mine");
    expect(propsOf(withThemeFiles(result.data)).source).toBe(theme().sections["main-cart"]!.source);
  });

  it("clean a page's values against the file's schema", () => {
    const result = check(site(theme(), node("main-cart", { settings: { title: "Hi", nope: 1 } })));
    if (!result.success) throw new Error("invalid");
    expect(propsOf(result.data).settings).toEqual({ title: { ar: "Hi", en: "Hi" } });
  });

  it("keep a page's values where the theme isn't at hand, or its file is gone", () => {
    const content = { sections: [section(node("main-cart"))] };
    const alone = validatePageContent(content, { serverChecks: CODE_SERVER_CHECKS });
    if (!alone.success) throw new Error(JSON.stringify(alone.issues));
    expect(alone.data.sections[0]!.componentTree![0]!.props).toEqual(node("main-cart").props);
    const gone = check(site(theme({ sections: {} })));
    if (!gone.success) throw new Error("invalid");
    expect(propsOf(withThemeFiles(gone.data))).toEqual(node("main-cart").props);
  });

  it("say which file is wrong, used or not", () => {
    expect(problems(site(theme({ snippets: {} })))).toContain("theme.sections.main-cart.source snippet_unknown");
    expect(problems(site(theme({ snippets: { line: "<hr>", spare: "<script>x</script>" } })))).toContain("theme.snippets.spare blocked_script");
    expect(problems(site(theme({ snippets: { line: "{{ 1 | nope }}" } })))).toEqual(["theme.snippets.line unknown_filter"]);
    expect(problems(site({ ...theme(), sections: { "../x": { source: "", schema: {} } } } as never))[0]).toContain("invalid_schema");
  });

  it("say what is wrong with the theme's own settings", () => {
    const group = (id: string) => ({ name: "Cards", settings: [{ type: "checkbox", id, label: "Badge" }] });
    const settings = (...schema: ReturnType<typeof group>[]) => problems(site(theme({ settings: { schema, values: {} } })));
    expect(settings(group("badge"))).toEqual([]);
    expect(settings(group("badge"), group("badge"))).toEqual(["theme.settings schema_invalid"]);
    expect(settings(group("colors"))).toEqual(["theme.settings schema_invalid"]);
    expect(problems(site(theme({ css: "a {" })))).toContain("theme.css css_invalid");
  });

  it("cap the theme's size", () => {
    const snippets = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`s${i}`, "x".repeat(60_000)]));
    expect(problems(site(theme({ snippets: { line: "<hr>", ...snippets } })))).toContain("theme code_too_large");
  });

  it("change nothing for a site without them", () => {
    const config = classicConfig();
    expect(withThemeFiles(config)).toBe(config);
    const result = validateSiteConfig(config, { serverChecks: CODE_SERVER_CHECKS });
    if (!result.success) throw new Error("invalid");
    expect(result.data).not.toHaveProperty("theme");
    // Snippets and page parts stay unknown to a section with its own code.
    const own = node("x", { file: undefined, source: "{% render 'line' %}", schema: SCHEMA });
    expect(problems(site(undefined, own))).toEqual(["pages.1.content.sections.0.componentTree.0.props.source tag_not_allowed"]);
  });
});
