import { beforeEach, describe, expect, it, vi } from "vitest";
import { createStorePage, saveStoreChrome, updateStorePage } from "@workspace/lib/store-sites/server";
import { readHeaderDesign, type SectionInstance } from "@workspace/store-sections/config";
import { InMemoryPendingStore } from "./pending";
import { createAgentRegistry } from "./registry";
import { createAgentRuntime } from "./runtime";
import { InMemoryReadCap } from "./services.server";
import { menuHrefAllowed, pageSlugFor } from "./skills/pages";
import { resetTables } from "./test/fake-db";
import type { AgentContext } from "./types";

/**
 * The pages skill (F-142m): pages, page SEO and the header menu, all drafts.
 * The lib writers are spies (test/setup.ts); stores and pages are the fake
 * database.
 */

const SELLER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const STORE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const OTHER_STORE = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const HOME = "11111111-1111-4111-8111-111111111111";
const ABOUT = "22222222-2222-4222-8222-222222222222";
const PRODUCT = "33333333-3333-4333-8333-333333333333";
const FOREIGN = "44444444-4444-4444-8444-444444444444";

const ctx: AgentContext = { sellerId: SELLER, storeId: STORE, locale: "en", source: "in_app" };

const header = (chromeDesign?: unknown): SectionInstance => ({
  id: "hdr",
  sectionId: "custom-section",
  version: 1,
  props: chromeDesign ? { chromeDesign } : {},
});

const customMenu = {
  menu: {
    mode: "custom",
    items: [
      { id: "m1", type: "link", href: "/about", label: { ar: "من نحن", en: "About" } },
      { id: "m2", type: "category", categoryId: "cat1", name: { en: "Dresses" } },
      { id: "m3", type: "link", href: "/collections/sale", label: { en: "Sale" } },
    ],
  },
};

const page = (id: string, slug: string, extra: Record<string, unknown> = {}) => ({
  id,
  storeId: STORE,
  slug,
  name: { en: slug },
  seo: {},
  isHome: false,
  kind: "page",
  showInNav: true,
  orderIndex: 1,
  ...extra,
});

function seed(sharedHeader: unknown = header(), chromeVersion = 4) {
  resetTables({
    stores: [{ id: STORE, sellerId: SELLER, status: "active", deletedAt: null, subdomain: "shop", settings: {}, sharedHeader, chromeVersion }],
    storePages: [
      page(HOME, "home", { isHome: true, orderIndex: 0, name: { ar: "الرئيسية", en: "Home" } }),
      page(ABOUT, "about", { name: { ar: "من نحن", en: "About" }, seo: { title: "Old title", ogImage: "https://x.com/a.jpg" } }),
      page(PRODUCT, "product", { kind: "product", showInNav: false, orderIndex: 2 }),
      { ...page(FOREIGN, "secret"), storeId: OTHER_STORE },
    ],
  });
}

const runtime = () =>
  createAgentRuntime({
    registry: createAgentRegistry(),
    credits: { claim: async () => ({ ok: true, reference: "r" }), refund: async () => undefined },
    logger: { record: async () => undefined },
    pending: new InMemoryPendingStore(),
    readCap: new InMemoryReadCap(),
  });

const confirm = async (tool: string, input: unknown) => {
  const rt = runtime();
  const proposal = await rt.proposeAction(ctx, tool, input);
  return { proposal, result: await rt.confirmAction(ctx, proposal.actionId) };
};

beforeEach(() => {
  vi.clearAllMocks();
  seed();
});

describe("list_pages", () => {
  it("lists this store's pages in order with the menu, never another store's", async () => {
    seed(header(customMenu));
    const read = (await runtime().runRead(ctx, "list_pages", {})) as { pages: Array<{ id: string; href: string | null }>; menu: { mode: string; items: unknown[] } };
    expect(read.pages.map((p) => p.id)).toEqual([HOME, ABOUT, PRODUCT]);
    expect(read.pages.map((p) => p.href)).toEqual(["/", "/about", null]);
    expect(read.menu).toMatchObject({ mode: "custom", version: 4 });
    expect(read.menu.items).toHaveLength(3);
  });

  it("shows no menu when there is no shared header", async () => {
    seed(null);
    expect(await runtime().runRead(ctx, "list_pages", {})).toMatchObject({ menu: null });
  });
});

describe("add_page", () => {
  it("creates the page with a slug made from the English name, as a draft", async () => {
    const { proposal, result } = await confirm("add_page", { name: { ar: "الأسئلة", en: "Questions & Answers" } });
    expect(proposal.card.lines.map((l) => l.key)).toEqual(["agent.card.pages.add.address", "agent.card.pages.add.empty", "agent.card.pages.draftOnly"]);
    expect(vi.mocked(createStorePage)).toHaveBeenCalledWith(SELLER, STORE, { name: { ar: "الأسئلة", en: "Questions & Answers" }, slug: "questions-answers" });
    expect(result.result).toMatchObject({ slug: "questions-answers", href: "/questions-answers" });
  });

  it("refuses a taken or reserved slug before writing", async () => {
    await expect(runtime().proposeAction(ctx, "add_page", { name: { en: "About" }, slug: "about" })).rejects.toMatchObject({ details: { reason: "slug_taken" } });
    await expect(runtime().proposeAction(ctx, "add_page", { name: { en: "Cart" }, slug: "cart" })).rejects.toMatchObject({ details: { reason: "reserved_slug" } });
    expect(createStorePage).not.toHaveBeenCalled();
  });

  it("maps a lib refusal to a clear error", async () => {
    vi.mocked(createStorePage).mockResolvedValueOnce({ success: false, error: "slug_taken" });
    const rt = runtime();
    const proposal = await rt.proposeAction(ctx, "add_page", { name: { en: "Team" } });
    await expect(rt.confirmAction(ctx, proposal.actionId)).rejects.toMatchObject({ code: "invalid_input", details: { reason: "slug_taken" } });
  });
});

describe("pageSlugFor", () => {
  it("makes a free slug, never a reserved one", () => {
    expect(pageSlugFor({ en: "About Us" }, [])).toBe("about-us");
    expect(pageSlugFor({ ar: "من نحن" }, [])).toBe("page");
    expect(pageSlugFor({ en: "About" }, ["about", "about-2"])).toBe("about-3");
    expect(pageSlugFor({ en: "Cart" }, [])).toBe("cart-2");
  });
});

describe("rename_page", () => {
  it("merges the name per language and changes the slug (high risk)", async () => {
    const { proposal } = await confirm("rename_page", { pageId: ABOUT, name: { en: "Our story" }, slug: "our-story" });
    expect(proposal.card.risk).toBe("high");
    expect(proposal.card.lines.map((l) => l.key)).toEqual([
      "agent.card.pages.rename.nameEn",
      "agent.card.pages.rename.slug",
      "agent.card.pages.rename.slugWarn",
      "agent.card.pages.draftOnly",
    ]);
    expect(vi.mocked(updateStorePage)).toHaveBeenCalledWith(SELLER, STORE, ABOUT, { name: { ar: "من نحن", en: "Our story" }, slug: "our-story" });
  });

  it("refuses an unknown page or another store's page as not_found", async () => {
    for (const id of [FOREIGN, "55555555-5555-4555-8555-555555555555"]) {
      await expect(runtime().proposeAction(ctx, "rename_page", { pageId: id, name: { en: "X" } })).rejects.toMatchObject({ code: "not_found" });
    }
    expect(updateStorePage).not.toHaveBeenCalled();
  });

  it("keeps the home and product page addresses", async () => {
    await expect(runtime().proposeAction(ctx, "rename_page", { pageId: HOME, slug: "start" })).rejects.toMatchObject({ details: { reason: "home_slug" } });
    await expect(runtime().proposeAction(ctx, "rename_page", { pageId: PRODUCT, slug: "item" })).rejects.toMatchObject({ details: { reason: "product_page_locked" } });
  });
});

describe("set_page_seo", () => {
  it("changes only the given fields and keeps the share photo", async () => {
    const { proposal } = await confirm("set_page_seo", { pageId: ABOUT, title: "About our shop", keywords: ["handmade", "gifts"] });
    expect(proposal.card.risk).toBe("high");
    expect(vi.mocked(updateStorePage)).toHaveBeenCalledWith(SELLER, STORE, ABOUT, {
      seo: { title: "About our shop", ogImage: "https://x.com/a.jpg", keywords: ["handmade", "gifts"] },
    });
  });

  it("is low risk when it only fills empty fields, and refuses an unknown page", async () => {
    const proposal = await runtime().proposeAction(ctx, "set_page_seo", { pageId: ABOUT, description: "Who we are" });
    expect(proposal.card.risk).toBe("low");
    await expect(runtime().proposeAction(ctx, "set_page_seo", { pageId: FOREIGN, title: "x" })).rejects.toMatchObject({ code: "not_found" });
  });

  it("refuses a title over 120 characters", async () => {
    await expect(runtime().proposeAction(ctx, "set_page_seo", { pageId: ABOUT, title: "x".repeat(121) })).rejects.toMatchObject({ code: "invalid_input" });
  });
});

describe("menuHrefAllowed", () => {
  const pages = [
    { slug: "home", isHome: true, kind: "page" },
    { slug: "about", isHome: false, kind: "page" },
    { slug: "product", isHome: false, kind: "product" },
  ];
  it("takes this store's pages, the product list and https only", () => {
    expect(menuHrefAllowed("/", pages)).toBe("/");
    expect(menuHrefAllowed("/about", pages)).toBe("/about");
    expect(menuHrefAllowed("/products", pages)).toBe("/products");
    expect(menuHrefAllowed("https://instagram.com/shop", pages)).toBe("https://instagram.com/shop");
    for (const bad of ["/missing", "/product", "/home", "http://x.com", "javascript:alert(1)", "//evil.com", "https://user:pw@x.com", "mailto:a@b.co", "https://localhost"]) {
      expect(menuHrefAllowed(bad, pages)).toBeNull();
    }
  });
});

describe("set_menu", () => {
  it("saves the new menu on the header against the chrome version (high risk)", async () => {
    seed(header(customMenu), 7);
    const items = [
      { keep: "m2" },
      { label: { ar: "من نحن", en: "About" }, href: "/about", children: [{ label: { en: "Instagram" }, href: "https://instagram.com/shop" }] },
      { label: { en: "All" }, href: "/products" },
      { label: { en: "Sale" }, href: "/collections/sale" },
    ];
    const { proposal, result } = await confirm("set_menu", { items });
    expect(proposal.card.risk).toBe("high");
    expect(proposal.card.lines.map((l) => l.key)).toEqual([
      "agent.card.pages.menu.replaces",
      "agent.card.pages.menu.kept",
      "agent.card.pages.menu.itemWithLinks",
      "agent.card.pages.menu.item",
      "agent.card.pages.menu.item",
      "agent.card.pages.draftOnly",
    ]);
    const [seller, store, part, instance, version] = vi.mocked(saveStoreChrome).mock.calls[0]!;
    expect([seller, store, part, version]).toEqual([SELLER, STORE, "header", 7]);
    const menu = readHeaderDesign(instance as SectionInstance).menu;
    expect(menu.mode).toBe("custom");
    expect(menu.items.map((i) => (i.type === "link" ? i.href : i.type))).toEqual(["category", "/about", "/products", "/collections/sale"]);
    expect(menu.items[0]).toEqual(customMenu.menu.items[1]);
    expect(result.result).toMatchObject({ version: 8 });
  });

  it("refuses a link to a missing page, another site over http, or javascript", async () => {
    for (const href of ["/missing", "http://evil.com", "javascript:alert(1)", "/secret"]) {
      await expect(runtime().proposeAction(ctx, "set_menu", { items: [{ label: { en: "X" }, href }] })).rejects.toMatchObject({
        code: "invalid_input",
        details: { reason: "bad_link" },
      });
    }
    await expect(runtime().proposeAction(ctx, "set_menu", { items: [{ keep: "nope" }] })).rejects.toMatchObject({ details: { reason: "unknown_menu_item" } });
    expect(saveStoreChrome).not.toHaveBeenCalled();
  });

  it("enforces the menu caps", async () => {
    const link = { label: { en: "About" }, href: "/about" };
    await expect(runtime().proposeAction(ctx, "set_menu", { items: Array.from({ length: 13 }, () => link) })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(runtime().proposeAction(ctx, "set_menu", { items: [{ ...link, children: Array.from({ length: 21 }, () => link) }] })).rejects.toMatchObject({
      code: "invalid_input",
    });
    const ok = await runtime().proposeAction(ctx, "set_menu", { items: Array.from({ length: 12 }, () => ({ ...link, children: Array.from({ length: 20 }, () => link) })) });
    expect(ok.card.title).toBe("agent.card.pages.menu.title");
  });

  it("returns a version_conflict error when the header was saved in between, and never overwrites", async () => {
    vi.mocked(saveStoreChrome).mockResolvedValueOnce({ success: false, error: "version_conflict" });
    const rt = runtime();
    const proposal = await rt.proposeAction(ctx, "set_menu", { items: [{ label: { en: "About" }, href: "/about" }] });
    await expect(rt.confirmAction(ctx, proposal.actionId)).rejects.toMatchObject({ code: "tool_failed", details: { reason: "version_conflict" } });
    expect(saveStoreChrome).toHaveBeenCalledTimes(1);
  });

  it("is not_found without a shared header, and refused on a code header", async () => {
    seed(null);
    await expect(runtime().proposeAction(ctx, "set_menu", { items: [{ label: { en: "About" }, href: "/about" }] })).rejects.toMatchObject({ code: "not_found" });
    seed({
      ...header(),
      props: { codePart: true },
      componentTree: [{ id: "c1", type: "code", props: { liquid: "<nav></nav>" }, children: [] }],
    });
    await expect(runtime().proposeAction(ctx, "set_menu", { items: [{ label: { en: "About" }, href: "/about" }] })).rejects.toMatchObject({
      details: { reason: "code_header" },
    });
    expect(saveStoreChrome).not.toHaveBeenCalled();
  });
});
