/**
 * A host for tests: one store's draft in memory behind the real `IdeAdapter`,
 * with the version rules of `blocks.server.ts` and the same file functions and
 * server checks. `host.edit` is "someone else" saving from another tab.
 */
import { readFileSync } from "node:fs";
import { CODE_TEMPLATES, type PageContent, type SectionInstance, type SiteConfig } from "@workspace/store-sections";
import { codeNodeFromFile } from "@workspace/store-sections/code-server";
import { CLASSIC_TOKENS } from "@workspace/store-sections/render";
import { chromeWithCode, codeSection, findCodeCard, replaceCards, type CodeProps } from "@workspace/lib/store-sites/blocks";
import { applyCodeValues, applyFile, codeNodeOfFile, codeValuesOf, draftWithChange, fileVersion, siteFiles, siteVersions, withSectionHidden, type SiteDraft, type SiteVersions } from "@workspace/lib/store-sites/site-files";
import type { IdeAdapter, IdeErrorKey, IdeResult, IdeSite } from "./ide-adapter.types";

export const HOME = "11111111-1111-4111-8111-111111111111";
export const ABOUT = "22222222-2222-4222-8222-222222222222";
export const BLOCK = "33333333-3333-4333-8333-333333333333";

const PROMO: CodeProps = {
  apiVersion: 1,
  name: "Summer offer",
  source: "<div class=\"promo\">{{ section.settings.title }}</div>",
  css: ".promo { padding: 40px; text-align: center; }",
  schema: { name: { ar: "عرض الصيف", en: "Summer offer" }, settings: [{ type: "text", id: "title", label: "Title", default: "Sale" }] },
  settings: { title: { ar: "تخفيضات الصيف", en: "Summer sale" } },
  blocks: [],
};

let made = 0;
const makeId = () => `n-t${++made}`;

/**
 * Tallaby Classic v10's element-tree build (Classic's page sections are Liquid since v11): the tests read a home
 * of Drag & Drop sections. It is the output guarded byte for byte by `classic/niche-content.test.ts`.
 */
const classicTreeConfig = (): SiteConfig =>
  (JSON.parse(readFileSync(new URL("../../../store-sections/src/templates/classic/__fixtures__/tallaby-classic.v10.json", import.meta.url), "utf8")) as { config: SiteConfig }).config;

/** A store on the default template (by default Classic v10's trees): home with its sections and one code section, an empty page and a saved block. */
export function templateDraft(templateKey?: string): SiteDraft {
  const config = templateKey ? CODE_TEMPLATES.find((t) => t.key === templateKey)!.config() : classicTreeConfig();
  const home = config.pages.find((p) => p.isHome)!;
  const promo: SectionInstance = { ...codeSection(PROMO, makeId), id: "s-promo" };
  return {
    defaultLocale: "ar",
    designSystem: config.designSystem ?? { colors: { primary: CLASSIC_TOKENS["--sf-brand"] }, typography: {}, spacing: {} },
    header: config.header ?? null,
    footer: config.footer ?? null,
    pages: [
      { id: HOME, slug: "", isHome: true, content: { ...home.content, sections: [...home.content.sections, promo] } },
      { id: ABOUT, slug: "about", isHome: false, content: { sections: [] } },
    ],
    blocks: [{ id: BLOCK, name: "Size guide", kind: "code", updatedAt: "2026-12-02 10:00:00.000001+00", instance: { ...codeSection(PROMO, makeId), id: "s-block" } }],
  };
}

type Read = Pick<SiteVersions, "pages" | "chromeVersion" | "designVersion">;

export function fakeHost(initial: SiteDraft = templateDraft()) {
  const host = {
    draft: initial,
    read: { pages: Object.fromEntries(initial.pages.map((p) => [p.id, 1])), chromeVersion: 1, designVersion: 1 } as Read,
    original: {} as Partial<Record<"header" | "footer", SectionInstance | null>> & { pages?: SiteDraft["pages"] },
    calls: [] as string[],
    site: (): IdeSite => structuredClone({ draft: host.draft, versions: siteVersions(host.draft, host.read) }),
    /** Someone else saves a page (or the header and footer, or the theme). */
    edit(change: (draft: SiteDraft) => SiteDraft, bump: { page?: string; chrome?: boolean; design?: boolean }) {
      host.draft = change(host.draft);
      if (bump.page) host.read = { ...host.read, pages: { ...host.read.pages, [bump.page]: (host.read.pages[bump.page] ?? 0) + 1 } };
      if (bump.chrome) host.read = { ...host.read, chromeVersion: host.read.chromeVersion + 1 };
      if (bump.design) host.read = { ...host.read, designVersion: host.read.designVersion + 1 };
    },
    editPage(pageId: string, change: (content: PageContent) => PageContent) {
      host.edit((d) => ({ ...d, pages: d.pages.map((p) => (p.id === pageId ? { ...p, content: change(p.content) } : p)) }), { page: pageId });
    },
    fileText: (id: string) => siteFiles(host.draft).find((f) => f.id === id)?.text,
  };

  const fail = (error: IdeErrorKey) => ({ success: false as const, error });
  const page = async (name: string, pageId: string, version: number, change: (content: PageContent) => PageContent | null): Promise<IdeResult<{ draftVersion: number }>> => {
    host.calls.push(name);
    const current = host.draft.pages.find((p) => p.id === pageId);
    if (!current) return fail("notFound");
    if (host.read.pages[pageId] !== version) return fail("versionConflict");
    const next = change(current.content);
    if (!next) return fail("notFound");
    host.editPage(pageId, () => structuredClone(next));
    return { success: true, data: { draftVersion: host.read.pages[pageId]! } };
  };
  const has = (content: PageContent, id: string) => content.sections.some((s) => s.id === id);

  const adapter: IdeAdapter = {
    load: async () => {
      host.calls.push("load");
      return { success: true, data: host.site() };
    },
    versions: async () => ({ success: true, data: { ...host.read, pages: { ...host.read.pages }, editedByAdminAt: null } }),
    saveFile: async ({ fileId, text, baseVersion }) => {
      host.calls.push(`save ${fileId}`);
      const before = siteVersions(host.draft, host.read);
      const version = fileVersion(fileId, before);
      if (version !== baseVersion) return fail(version === null && fileId !== "card" ? "notFound" : "versionConflict");
      const applied = applyFile(host.draft, fileId, text, { codeFromFile: codeNodeFromFile as never });
      if (!applied.success) return applied.error === "not_found" ? fail("notFound") : { ...fail("invalidContent"), issues: applied.issues };
      const { change } = applied;
      if (change.type === "page") host.editPage(change.pageId, () => change.content);
      else if (change.type === "theme") host.edit((d) => ({ ...d, designSystem: change.designSystem }), { design: true });
      else if (change.type === "chrome") host.edit((d) => ({ ...d, [change.part]: change.instance }), { chrome: true });
      else if (change.type === "card") for (const p of host.draft.pages) host.editPage(p.id, (content) => replaceCards(content, change.code, makeId).content);
      else if (change.type === "files") host.edit((d) => draftWithChange(d, change, makeId), { design: true });
      else host.edit((d) => ({ ...d, blocks: d.blocks.map((b) => (b.id === change.blockId ? { ...b, instance: change.instance, updatedAt: `${b.updatedAt}x` } : b)) }), {});
      const versions = siteVersions(host.draft, host.read);
      return { success: true, data: { versions: structuredClone(versions), file: siteFiles(host.draft).find((f) => f.id === fileId) ?? null } };
    },
    saveValues: async ({ fileId, values, baseVersion }) => {
      host.calls.push(`values ${fileId}`);
      const version = fileVersion(fileId, siteVersions(host.draft, host.read));
      if (version !== baseVersion) return fail(version === null && fileId !== "card" ? "notFound" : "versionConflict");
      const change = applyCodeValues(host.draft, fileId, structuredClone(values));
      if (!change) return fail("notCode");
      host.edit((d) => draftWithChange(d, change, makeId), {
        ...(change.type === "page" && { page: change.pageId }),
        ...(change.type === "chrome" && { chrome: true }),
      });
      if (change.type === "card") for (const p of host.draft.pages) host.editPage(p.id, (content) => content);
      const node = codeNodeOfFile(host.draft, fileId);
      return { success: true, data: structuredClone({ versions: siteVersions(host.draft, host.read), values: node && codeValuesOf(node) }) };
    },
    changeThemeFile: async ({ type, add, remove, version }) => {
      host.calls.push(`theme file ${[remove && `-${remove}`, add && `+${add.name}`].filter(Boolean).join(" ")}`);
      if (version !== host.read.designVersion) return fail("versionConflict");
      const key = type === "section" ? "sections" : "snippets";
      const files: Record<string, unknown> = { ...host.draft.theme![key] };
      if (add && Object.hasOwn(files, add.name)) return fail("fileNameTaken");
      if (remove) delete files[remove];
      if (add) files[add.name] = type === "section" ? { source: add.text, schema: { name: add.name } } : add.text;
      host.edit((d) => ({ ...d, theme: { ...d.theme!, [key]: files } as never }), { design: true });
      return { success: true, data: null };
    },
    sections: {
      add: async ({ pageId, afterSectionId, code, version }) => {
        const section = structuredClone(codeSection(code, makeId));
        const result = await page("add", pageId, version, (content) => {
          const at = afterSectionId === null ? 0 : content.sections.findIndex((s) => s.id === afterSectionId) + 1;
          return { ...content, sections: [...content.sections.slice(0, at), section, ...content.sections.slice(at)] };
        });
        return result.success ? { success: true, data: { ...result.data, sectionId: section.id } } : result;
      },
      remove: ({ pageId, sectionId, version }) => page("remove", pageId, version, (c) => (has(c, sectionId) ? { ...c, sections: c.sections.filter((s) => s.id !== sectionId) } : null)),
      move: ({ pageId, sectionId, toIndex, version }) =>
        page("move", pageId, version, (c) => {
          const section = c.sections.find((s) => s.id === sectionId);
          const others = c.sections.filter((s) => s !== section);
          return section ? { ...c, sections: [...others.slice(0, toIndex), section, ...others.slice(toIndex)] } : null;
        }),
      setHidden: ({ pageId, sectionId, hidden, version }) =>
        page("setHidden", pageId, version, (c) => (has(c, sectionId) ? { ...c, sections: c.sections.map((s) => (s.id === sectionId ? withSectionHidden(s, hidden) : s)) } : null)),
      savePage: ({ pageId, content, version }) => page("savePage", pageId, version, () => content),
    },
    blocks: {
      save: async ({ name, instance }) => {
        const block = { id: `44444444-4444-4444-8444-${String(++made).padStart(12, "0")}`, name, kind: "code" as const, updatedAt: "2026-12-02 11:00:00+00", instance: instance as SectionInstance };
        host.draft = { ...host.draft, blocks: [block, ...host.draft.blocks] };
        return { success: true, data: block };
      },
      rename: async (blockId, name) => {
        host.draft = { ...host.draft, blocks: host.draft.blocks.map((b) => (b.id === blockId ? { ...b, name } : b)) };
        return { success: true, data: { name } };
      },
      remove: async (blockId) => {
        host.draft = { ...host.draft, blocks: host.draft.blocks.filter((b) => b.id !== blockId) };
        return { success: true, data: null };
      },
    },
    parts: {
      replace: async (part, code, version, converted) => {
        host.calls.push(`replace ${part}`);
        if (version !== fileVersion(part, siteVersions(host.draft, host.read))) return fail("versionConflict");
        if (part === "card") {
          if (!findCodeCard(host.draft.pages).lists) return fail("noProductLists");
          host.original.pages ??= structuredClone(host.draft.pages);
          for (const p of host.draft.pages) host.editPage(p.id, (content) => replaceCards(content, code, makeId).content);
          return { success: true, data: null };
        }
        host.original[part] ??= structuredClone(host.draft[part]);
        host.edit((d) => ({ ...d, [part]: chromeWithCode(part, d[part], code, makeId, converted) }), { chrome: true });
        return { success: true, data: null };
      },
      restore: async (part, version) => {
        host.calls.push(`restore ${part}`);
        if (version !== fileVersion(part, siteVersions(host.draft, host.read))) return fail("versionConflict");
        if (part === "card") {
          if (!host.original.pages) return fail("noOriginal");
          for (const p of host.original.pages) host.editPage(p.id, () => p.content);
          return { success: true, data: null };
        }
        if (!host.original[part]) return fail("noOriginal");
        host.edit((d) => ({ ...d, [part]: host.original[part] }), { chrome: true });
        return { success: true, data: null };
      },
    },
    previewCode: async () => fail("generic") as never,
    previewCard: async () => fail("generic") as never,
    previewLink: async () => ({ success: true, data: { url: "https://example.com", expiresAt: 0 } }),
    publish: async () => ({ success: true, data: { revisionId: "r1", revisionNumber: 7 } }),
  };
  return { host, adapter };
}
