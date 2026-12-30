import { isTemplatePage } from "@workspace/store-sections";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { and, db, eq, isNull, storePages, stores } from "@workspace/db";
import { createStorePage, updateStorePage, saveStoreChrome } from "@workspace/lib/store-sites/server";
import {
  chromeText,
  isCodePart,
  MAX_MENU_ITEMS,
  MAX_PAGES,
  MAX_SUB_LINKS,
  pageSeoSchema,
  readHeaderDesign,
  RESERVED_PAGE_SLUGS,
  sectionInstanceSchema,
  SEO_KEYWORD_MAX_LENGTH,
  SEO_KEYWORDS_MAX,
  setHeaderDesign,
  type ChromeMenuItem,
  type ChromeText,
  type SectionInstance,
} from "@workspace/store-sections/config";
import { requireOwnedStore } from "../guards.server";
import { sameJson } from "../json.lib";
import { AgentError, type AgentContext, type AgentTool, type ConfirmLine, type Skill } from "../types";

/**
 * Pages skill (spec §5.2, F-142m): add and rename the store's website pages,
 * set a page's SEO and replace the header menu. Pages and the menu are drafts
 * (rule 12): they reach the live site when the seller publishes, and the cards
 * say so. Page writes go through `createStorePage` / `updateStorePage` like the
 * editor's Pages panel (which does nothing besides the lib call: no cache, a
 * new page starts empty). The menu is the shared header's `chromeDesign`
 * (Website › Header & footer), changed with `setHeaderDesign` and saved by
 * `saveStoreChrome` against `stores.chrome_version`; a save in between is a
 * `version_conflict`, never an overwrite. Menu links lead only to this store's
 * pages (`/` and `/<slug>`, as the Header & footer page links them), the
 * store's product list (`/products`) or an https site; anything else is
 * `invalid_input`. Ids never come from the model except a page id, which must
 * be one of this store's pages (rule 5).
 */

/** Same format as the lib's page slugs (`PAGE_SLUG_RE` in store-sites/server). */
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Store routes a menu may link to besides the pages: the product list. */
const STORE_ROUTES = ["/products"] as const;

const nameText = z.string().trim().max(80);
const pageName = z
  .object({ ar: nameText.optional(), en: nameText.optional() })
  .strict()
  .refine((v) => Boolean(v.ar || v.en), "a name in Arabic or English");
const slugInput = z.string().trim().toLowerCase().regex(SLUG_RE, "lowercase letters, digits and dashes, like about-us");
const pageId = z.string().trim().regex(UUID_RE, "a page id from list_pages");

const menuLabel = z
  .object({ ar: z.string().trim().max(80).optional(), en: z.string().trim().max(80).optional() })
  .strict()
  .refine((v) => Boolean(v.ar || v.en), "a label in Arabic or English");
const menuHref = z.string().trim().min(1).max(2048);
const subLink = z.object({ label: menuLabel, href: menuHref }).strict();
const linkEntry = z.object({ label: menuLabel, href: menuHref, children: z.array(subLink).max(MAX_SUB_LINKS).optional() }).strict();
/** An item of the current menu kept as it is (a category or brand item too), by its id from list_pages. */
const keepEntry = z.object({ keep: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/, "a menu item id from list_pages") }).strict();
const menuEntry = z.union([linkEntry, keepEntry]);

const listInput = z.object({}).strict();
const addInput = z.object({ name: pageName, slug: slugInput.optional() }).strict();
const renameInput = z
  .object({ pageId, name: pageName.optional(), slug: slugInput.optional() })
  .strict()
  .refine((v) => v.name !== undefined || v.slug !== undefined, "a new name or slug");
const seoInput = z
  .object({
    pageId,
    title: z.string().trim().max(120).optional(),
    description: z.string().trim().max(320).optional(),
    keywords: z.array(z.string().trim().min(1).max(SEO_KEYWORD_MAX_LENGTH)).max(SEO_KEYWORDS_MAX).optional(),
  })
  .strict()
  .refine((v) => v.title !== undefined || v.description !== undefined || v.keywords !== undefined, "a title, description or keywords");
const menuInput = z.object({ items: z.array(menuEntry).min(1).max(MAX_MENU_ITEMS) }).strict();

type AddInput = z.infer<typeof addInput>;
type RenameInput = z.infer<typeof renameInput>;
type SeoInput = z.infer<typeof seoInput>;
type MenuInput = z.infer<typeof menuInput>;

type PageSeo = { title?: string; description?: string; ogImage?: string; noindex?: boolean; keywords?: string[] };
type PageRow = { id: string; slug: string; name: ChromeText; seo: PageSeo; isHome: boolean; kind: string; showInNav: boolean; orderIndex: number };

/** A clear refusal the model can repeat to the seller; nothing was written. */
const refuse = (reason: string, message: string): never => {
  throw new AgentError("invalid_input", message, { reason });
};

/** This store's draft pages in menu order (the store is checked first). */
async function loadPages(ctx: AgentContext, forWrite: boolean): Promise<PageRow[]> {
  await requireOwnedStore(ctx, { forWrite });
  const rows = await db
    .select({
      id: storePages.id,
      slug: storePages.slug,
      name: storePages.name,
      seo: storePages.seo,
      isHome: storePages.isHome,
      kind: storePages.kind,
      showInNav: storePages.showInNav,
      orderIndex: storePages.orderIndex,
    })
    .from(storePages)
    .where(eq(storePages.storeId, ctx.storeId))
    .orderBy(storePages.orderIndex);
  return (rows as PageRow[])
    .map((row) => ({ ...row, name: (row.name ?? {}) as ChromeText, seo: (row.seo ?? {}) as PageSeo }))
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

async function ownPage(ctx: AgentContext, id: string, forWrite: boolean): Promise<{ page: PageRow; pages: PageRow[] }> {
  const pages = await loadPages(ctx, forWrite);
  const page = pages.find((p) => p.id === id.toLowerCase());
  if (!page) throw new AgentError("not_found", "That page isn't in this store. Read list_pages for the page ids.");
  return { page, pages };
}

type Header = { instance: SectionInstance | null; version: number };

/** The shared header draft and `stores.chrome_version`. */
async function loadHeader(ctx: AgentContext): Promise<Header> {
  const [row] = await db
    .select({ sharedHeader: stores.sharedHeader, chromeVersion: stores.chromeVersion })
    .from(stores)
    .where(and(eq(stores.id, ctx.storeId), eq(stores.sellerId, ctx.sellerId), isNull(stores.deletedAt)))
    .limit(1);
  if (!row) throw new AgentError("not_found", "Store not found.");
  const parsed = sectionInstanceSchema.safeParse(row.sharedHeader);
  return { instance: parsed.success ? (parsed.data as SectionInstance) : null, version: Number(row.chromeVersion ?? 0) };
}

/** The header whose menu can be replaced, or a clear refusal. */
function editableHeader(header: Header): SectionInstance {
  if (!header.instance) throw new AgentError("not_found", "This store's website has no shared header yet, so there is no menu to change. Open the editor first.");
  if (isCodePart(header.instance)) refuse("code_header", "This header is the seller's own code: its menu is in the code, not in the menu settings.");
  return header.instance;
}

/** The current menu as list_pages shows it (null without a shared header). */
function menuOf(header: Header) {
  if (!header.instance) return null;
  const { menu } = readHeaderDesign(header.instance);
  return { mode: isCodePart(header.instance) ? ("code" as const) : menu.mode, items: menu.items, version: header.version };
}

/** A slug from the English name (Arabic-only names get "page"), free in this store. */
export function pageSlugFor(name: ChromeText, taken: readonly string[]): string {
  const base =
    (name.en ?? "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50)
      .replace(/-+$/g, "") || "page";
  const used = new Set<string>([...taken, ...RESERVED_PAGE_SLUGS]);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
}

/**
 * Where a menu link may lead: `/` (home), `/<slug>` of one of this store's
 * pages (not the product page), the product list, or an https site. Returns
 * the cleaned link, or null.
 */
export function menuHrefAllowed(href: string, pages: readonly Pick<PageRow, "slug" | "isHome" | "kind">[], current: ReadonlySet<string> = new Set()): string | null {
  const value = href.trim();
  // A link already in the seller's menu (saved and cleaned by the Header & footer page) may stay.
  if (current.has(value)) return value;
  if (value === "/") return pages.some((p) => p.isHome) ? "/" : null;
  if ((STORE_ROUTES as readonly string[]).includes(value)) return value;
  if (value.startsWith("/")) {
    const slug = value.slice(1);
    return pages.some((p) => !p.isHome && !isTemplatePage(p) && p.slug === slug) ? value : null;
  }
  if (!/^https:\/\//i.test(value) || /[\s<>"'`\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || !url.hostname.includes(".") || url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

const newId = () => `i${randomUUID().replace(/-/g, "").slice(0, 10)}`;
const label = (text: ChromeText, locale: string) => chromeText(text, locale);
const showName = (page: Pick<PageRow, "name" | "slug">, locale: string) => label(page.name, locale) || page.slug;

/** Only what really changes, so the card never lists a no-op. */
function changeLines(changes: Array<[key: string, before: string | undefined, after: string | undefined]>): ConfirmLine[] {
  return changes
    .filter(([, before, after]) => (before ?? "") !== (after ?? ""))
    .map(([key, before, after]) => ({ key, params: { before: before || "-", after: after || "-" } }));
}

const pageRefused = (error: string): never => {
  if (error === "not_found") throw new AgentError("not_found", "That page isn't in this store.");
  if (error === "store_read_only") throw new AgentError("store_read_only");
  const messages: Record<string, string> = {
    slug_taken: "Another page already uses that address. Pick another slug.",
    reserved_slug: "That address belongs to the store itself (like products or cart). Pick another slug.",
    invalid_slug: "The slug can only have lowercase letters, digits and dashes.",
    too_many_pages: `The store already has the most pages (${MAX_PAGES}).`,
    product_page_locked: "The product page keeps its address; it can only be renamed.",
  };
  return refuse(error, messages[error] ?? `Refused: ${error}.`);
};

const draftOnly: ConfirmLine = { key: "agent.card.pages.draftOnly" };

export function pagesSkill(): Skill {
  const listPages: AgentTool<z.infer<typeof listInput>> = {
    name: "list_pages",
    skill: "pages",
    description: "The store's website pages (id, name, slug, home, kind, in menu, SEO) in menu order, and the header menu.",
    input: listInput,
    kind: "read",
    credits: 0,
    run: async (ctx) => {
      const [pages, header] = await Promise.all([loadPages(ctx, false), loadHeader(ctx)]);
      return {
        data: {
          pages: pages.map((p) => ({
            id: p.id,
            name: p.name,
            slug: p.slug,
            href: p.isHome ? "/" : isTemplatePage(p) ? null : `/${p.slug}`,
            isHome: p.isHome,
            kind: p.kind,
            showInNav: p.showInNav,
            seo: { title: p.seo.title ?? null, description: p.seo.description ?? null, keywords: p.seo.keywords ?? [] },
          })),
          menu: menuOf(header),
          maxPages: MAX_PAGES,
        },
      };
    },
  };

  /** The slug a new page gets: the given one (refused when taken or reserved), else one made from its name. */
  function plannedSlug(input: AddInput, pages: PageRow[]): string {
    if (pages.length >= MAX_PAGES) refuse("too_many_pages", `The store already has the most pages (${MAX_PAGES}).`);
    if (!input.slug) return pageSlugFor(input.name, pages.map((p) => p.slug));
    if ((RESERVED_PAGE_SLUGS as readonly string[]).includes(input.slug)) pageRefused("reserved_slug");
    if (pages.some((p) => p.slug === input.slug)) pageRefused("slug_taken");
    return input.slug;
  }

  const addPage: AgentTool<AddInput> = {
    name: "add_page",
    skill: "pages",
    description: "Add a new, empty website page at the end of the menu. name in Arabic and/or English; slug optional (made from the English name).",
    input: addInput,
    kind: "write",
    credits: 1,
    preview: async (ctx, input) => {
      const pages = await loadPages(ctx, false);
      const slug = plannedSlug(input, pages);
      return {
        title: "agent.card.pages.add.title",
        params: { name: label(input.name, ctx.locale) },
        lines: [{ key: "agent.card.pages.add.address", params: { href: `/${slug}` } }, { key: "agent.card.pages.add.empty" }, draftOnly],
        risk: "low",
      };
    },
    run: async (ctx, input) => {
      const pages = await loadPages(ctx, true);
      const slug = plannedSlug(input, pages);
      const result = await createStorePage(ctx.sellerId, ctx.storeId, { name: input.name, slug });
      if (!result.success) return pageRefused(result.error);
      return { data: { id: result.data.id, slug: result.data.slug, href: `/${result.data.slug}` }, resultRef: { pageId: result.data.id, slug: result.data.slug } };
    },
  };

  /** The rename as the lib will apply it: names merged per language, the slug checked like the lib does. */
  function renamePlan(page: PageRow, pages: PageRow[], input: RenameInput) {
    const name = input.name ? { ...page.name, ...input.name } : undefined;
    let slug: string | undefined;
    if (input.slug !== undefined && input.slug !== page.slug) {
      if (page.isHome) refuse("home_slug", "The home page's address is always the store's main link; only its name can change.");
      if (isTemplatePage(page)) pageRefused("product_page_locked");
      if ((RESERVED_PAGE_SLUGS as readonly string[]).includes(input.slug)) pageRefused("reserved_slug");
      if (pages.some((p) => p.id !== page.id && p.slug === input.slug)) pageRefused("slug_taken");
      slug = input.slug;
    }
    if (!slug && (!name || JSON.stringify(name) === JSON.stringify(page.name))) refuse("no_change", "Nothing to change: that is already the page's name and address.");
    return { name, slug };
  }

  const renamePage: AgentTool<RenameInput> = {
    name: "rename_page",
    skill: "pages",
    description: "Rename a page (name per language; a missing language keeps its name) and/or change its slug (its address). The home page keeps its address.",
    input: renameInput,
    kind: "write",
    credits: 1,
    preview: async (ctx, input) => {
      const { page, pages } = await ownPage(ctx, input.pageId, false);
      const { name, slug } = renamePlan(page, pages, input);
      return {
        title: "agent.card.pages.rename.title",
        params: { name: showName(page, ctx.locale) },
        lines: [
          ...(name ? changeLines([["agent.card.pages.rename.nameAr", page.name.ar, name.ar], ["agent.card.pages.rename.nameEn", page.name.en, name.en]]) : []),
          ...(slug ? [{ key: "agent.card.pages.rename.slug", params: { before: `/${page.slug}`, after: `/${slug}` } }, { key: "agent.card.pages.rename.slugWarn" }] : []),
          draftOnly,
        ],
        risk: slug ? "high" : "low",
      };
    },
    run: async (ctx, input) => {
      const { page, pages } = await ownPage(ctx, input.pageId, true);
      const { name, slug } = renamePlan(page, pages, input);
      const result = await updateStorePage(ctx.sellerId, ctx.storeId, page.id, { ...(name && { name }), ...(slug && { slug }) });
      if (!result.success) return pageRefused(result.error);
      return { data: { id: page.id, name: name ?? page.name, slug: slug ?? page.slug }, resultRef: { pageId: page.id, ...(slug && { slug, previousSlug: page.slug }) } };
    },
  };

  /** The page's SEO with the given fields changed ("" clears one); the rest (share photo, noindex) kept. */
  function seoPlan(page: PageRow, input: SeoInput): PageSeo {
    const next: PageSeo = { ...page.seo };
    for (const field of ["title", "description"] as const) {
      const value = input[field];
      if (value === undefined) continue;
      if (value) next[field] = value;
      else delete next[field];
    }
    if (input.keywords !== undefined) {
      if (input.keywords.length) next.keywords = input.keywords;
      else delete next.keywords;
    }
    const parsed = pageSeoSchema.safeParse(next);
    if (!parsed.success) refuse("invalid_seo", "Those SEO values are not valid.");
    return parsed.data as PageSeo;
  }

  const setPageSeo: AgentTool<SeoInput> = {
    name: "set_page_seo",
    skill: "pages",
    description: `Set a page's search title (≤120), description (≤320) and keywords (≤${SEO_KEYWORDS_MAX}). Only the given ones change; "" clears one.`,
    input: seoInput,
    kind: "write",
    credits: 1,
    autonomy: () => "auto",
    undo: async (ctx, saved) => {
      const { page } = await ownPage(ctx, String(saved.pageId), true);
      if (!sameJson(page.seo, saved.after)) throw new AgentError("changed_since", "The page's search text was changed after this.");
      const result = await updateStorePage(ctx.sellerId, ctx.storeId, page.id, { seo: saved.before as PageSeo });
      if (!result.success) return pageRefused(result.error);
      return { data: { id: page.id } };
    },
    preview: async (ctx, input) => {
      const { page } = await ownPage(ctx, input.pageId, false);
      const next = seoPlan(page, input);
      const lines = changeLines([
        ["agent.card.pages.seo.titleLine", page.seo.title, next.title],
        ["agent.card.pages.seo.description", page.seo.description, next.description],
        ["agent.card.pages.seo.keywords", (page.seo.keywords ?? []).join(", "), (next.keywords ?? []).join(", ")],
      ]);
      if (!lines.length) refuse("no_change", "Nothing to change: the page already has these SEO values.");
      // Replacing or clearing words the seller already wrote is high risk.
      const replaces = lines.some((line) => line.params?.before !== "-");
      return { title: "agent.card.pages.seo.title", params: { name: showName(page, ctx.locale) }, lines: [...lines, draftOnly], risk: replaces ? "high" : "low" };
    },
    run: async (ctx, input) => {
      const { page } = await ownPage(ctx, input.pageId, true);
      const seo = seoPlan(page, input);
      const result = await updateStorePage(ctx.sellerId, ctx.storeId, page.id, { seo });
      if (!result.success) return pageRefused(result.error);
      return { data: { id: page.id, seo }, undo: { pageId: page.id, before: page.seo, after: seo }, resultRef: { pageId: page.id, fields: Object.keys(input).filter((k) => k !== "pageId") } };
    },
  };

  /** The menu items to save; every link checked against this store's pages. */
  function menuItems(input: MenuInput, pages: PageRow[], header: SectionInstance): ChromeMenuItem[] {
    const before = readHeaderDesign(header).menu;
    const saved = before.mode === "custom" ? before.items : [];
    const current = new Set(saved.flatMap((item) => (item.type === "link" ? [item.href, ...(item.links ?? []).map((link) => link.href)] : [])));
    const href = (value: string) =>
      menuHrefAllowed(value, pages, current) ?? refuse("bad_link", `"${value.slice(0, 120)}" can't be in the menu. Use one of this store's pages (from list_pages), /products, or an https link.`);
    const kept = new Set<string>();
    return input.items.map((item) => {
      if ("keep" in item) {
        const found = saved.find((entry) => entry.id === item.keep);
        if (!found) refuse("unknown_menu_item", `"${item.keep}" is not an item of the current menu. Read list_pages for the menu item ids.`);
        if (kept.has(item.keep)) refuse("duplicate_menu_item", `"${item.keep}" is in the menu twice.`);
        kept.add(item.keep);
        return found!;
      }
      const links = (item.children ?? []).map((child) => ({ id: newId(), href: href(child.href), label: child.label as ChromeText }));
      return { id: newId(), type: "link" as const, href: href(item.href), label: item.label as ChromeText, ...(links.length > 0 && { links }) };
    });
  }

  /** The card's name of a menu item: its label, else the category or brand name it was picked with. */
  const itemLabel = (item: ChromeMenuItem, locale: string) => label(item.label ?? ("name" in item ? item.name : {}), locale) || item.type;

  /** The header with the new menu; refuses when cleaning would drop anything (nothing is cut silently). */
  function withMenu(header: SectionInstance, items: ChromeMenuItem[]): SectionInstance {
    const design = readHeaderDesign(header);
    const next = setHeaderDesign(header, { ...design, menu: { ...design.menu, mode: "custom", items } });
    const saved = readHeaderDesign(next).menu.items;
    const count = (list: ChromeMenuItem[]) => list.reduce((sum, item) => sum + 1 + ("links" in item ? (item.links?.length ?? 0) : 0), 0);
    if (count(saved) !== count(items)) refuse("bad_link", "Some menu links are not valid.");
    return next;
  }

  const setMenu: AgentTool<MenuInput> = {
    name: "set_menu",
    skill: "pages",
    description: `Replace the whole header menu. Up to ${MAX_MENU_ITEMS} items, each with up to ${MAX_SUB_LINKS} drop-down links (children). href: "/" or "/<slug>" of a page from list_pages, "/products", a link already in the menu, or an https link. {keep: id} keeps a current item as it is.`,
    input: menuInput,
    kind: "write",
    credits: 1,
    autonomy: () => "auto",
    undo: async (ctx, saved) => {
      await requireOwnedStore(ctx, { forWrite: true });
      const header = await loadHeader(ctx);
      if (header.version !== saved.savedVersion) throw new AgentError("changed_since", "The header was changed after this.");
      const result = await saveStoreChrome(ctx.sellerId, ctx.storeId, "header", saved.before as SectionInstance, header.version);
      if (!result.success) throw new AgentError(result.error === "version_conflict" ? "changed_since" : "tool_failed", "The menu could not be put back.");
      return { data: { version: result.data.version } };
    },
    preview: async (ctx, input) => {
      const [pages, header] = await Promise.all([loadPages(ctx, false), loadHeader(ctx)]);
      const current = editableHeader(header);
      const items = menuItems(input, pages, current);
      withMenu(current, items);
      const before = readHeaderDesign(current).menu;
      return {
        title: "agent.card.pages.menu.title",
        params: { count: items.length },
        lines: [
          before.mode === "custom" ? { key: "agent.card.pages.menu.replaces", params: { count: before.items.length } } : { key: "agent.card.pages.menu.replacesTheme" },
          ...items.map((item) =>
            item.type === "link"
              ? item.links?.length
                ? { key: "agent.card.pages.menu.itemWithLinks", params: { label: itemLabel(item, ctx.locale), href: item.href, links: item.links.length } }
                : { key: "agent.card.pages.menu.item", params: { label: itemLabel(item, ctx.locale), href: item.href } }
              : { key: "agent.card.pages.menu.kept", params: { label: itemLabel(item, ctx.locale) } },
          ),
          draftOnly,
        ],
        risk: "high",
      };
    },
    run: async (ctx, input) => {
      const [pages, header] = await Promise.all([loadPages(ctx, true), loadHeader(ctx)]);
      const current = editableHeader(header);
      const next = withMenu(current, menuItems(input, pages, current));
      const result = await saveStoreChrome(ctx.sellerId, ctx.storeId, "header", next, header.version);
      if (!result.success) {
        if (result.error === "not_found") throw new AgentError("not_found");
        if (result.error === "store_read_only") throw new AgentError("store_read_only");
        if (result.error === "version_conflict") {
          throw new AgentError("tool_failed", "The header was saved somewhere else just now. Read list_pages again and propose the menu again.", { reason: "version_conflict" });
        }
        return refuse(result.error, "The header with this menu is not valid.");
      }
      return { undo: { before: header.instance, savedVersion: result.data.version }, data: { version: result.data.version, items: input.items.length }, resultRef: { items: input.items.length, version: result.data.version } };
    },
  };

  return {
    id: "pages",
    summary: "Website pages: add, rename, a page's search text, the header menu.",
    pages: ["/stores/[storeId]/website/pages"],
    rules: PAGES_RULES,
    tools: [listPages, addPage, renamePage, setPageSeo, setMenu],
  };
}

const PAGES_RULES = `Skill: pages. You add and rename one store's website pages, set a page's SEO and change the header menu.
- Read list_pages first: it gives each page's id, name, slug and the current menu. Never invent a page id.
- add_page makes an empty page; the seller adds sections in the editor.
- Write page names in Arabic and English. Slugs are short English words with dashes, like about-us.
- The home page keeps its address; the product page keeps its address and stays out of the menu.
- set_page_seo: only the fields the seller asked for; "" clears one.
- set_menu replaces the whole menu. Keep the items the seller didn't ask to change: pass {keep: id} for each, in order.
- When the menu is the theme's (mode "theme"), set_menu starts the seller's own menu; say the theme's menu is replaced.
- Menu links: "/" (home), "/<slug>" of a page from list_pages, "/products", a link already in the menu, or an https link. Nothing else.
- In the seller's own menu (mode "custom") a new page shows only after set_menu adds it.
- At most ${MAX_MENU_ITEMS} menu items, each with at most ${MAX_SUB_LINKS} drop-down links. When it's full, say so.
- Pages and the menu are saved to the draft; shoppers see them after the seller publishes. Say so.
- Writes are proposals: the seller sees a card and confirms. Say what you proposed in one short line.`;
