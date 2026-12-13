import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyStoreShippingTemplate, updateStoreSettings, updateStoreSocialLinks } from "@workspace/lib/stores/server";
import { agentCreateProduct } from "@workspace/lib/products/agent/server";
import { placeLabel } from "@workspace/lib/places";
import { publishNewStoreIfReady } from "@workspace/lib/store-sites/auto-publish";
import { saveStoreDesignSystem } from "@workspace/lib/store-sites/server";
import { matchPlaceNames } from "./places.lib";
import { createAgentRegistry } from "./registry";
import { InMemoryPendingStore } from "./pending";
import { createAgentRuntime } from "./runtime";
import { InMemoryReadCap } from "./services.server";
import { resetTables, tables } from "./test/fake-db";
import type { AgentContext } from "./types";

const SELLER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const STORE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const ctx: AgentContext = { sellerId: SELLER, storeId: STORE, locale: "en", source: "in_app" };

const runtime = () =>
  createAgentRuntime({
    registry: createAgentRegistry(),
    credits: { claim: async () => ({ ok: true, reference: "r" }), refund: async () => undefined },
    logger: { record: async () => undefined },
    pending: new InMemoryPendingStore(),
    readCap: new InMemoryReadCap(),
  });

const confirm = async (tool: string, input: unknown, c: AgentContext = ctx) => {
  const rt = runtime();
  const proposal = await rt.proposeAction(c, tool, input);
  return { proposal, result: await rt.confirmAction(c, proposal.actionId) };
};

beforeEach(() => {
  vi.clearAllMocks();
  resetTables({
    stores: [
      {
        id: STORE,
        sellerId: SELLER,
        status: "active",
        deletedAt: null,
        subdomain: "shop",
        settings: {},
        contact: { phone: "01000000000", email: "old@shop.com", social: [{ platform: "instagram", value: "https://www.instagram.com/old", enabled: true, order: 0 }] },
        seo: { titleTemplate: "%s | Shop", indexing: true },
      },
    ],
    sellers: [{ id: SELLER, status: "approved", returnPolicy: "Old policy", subdomain: "shop" }],
    storeDesignSystems: [{ storeId: STORE, colors: { background: "#ffffff", primary: "#000000" }, typography: { headingFont: "Cairo" }, spacing: { borderRadius: 8 }, motion: { reveal: false }, version: 4 }],
  });
});

describe("places in code", () => {
  it("matches exact Arabic and English names and groupings, and reports the rest", () => {
    const m = matchPlaceNames(["القاهرة", "Giza", "الجيزة", "باقي المحافظات", "Narnia"]);
    expect(m.keys).toEqual(["EG/CAIRO", "EG/GIZA", "EG"]);
    expect(m.unmatched).toEqual(["Narnia"]);
  });

  it("matches other countries and labels with their parent only when asked to", () => {
    const names = ["الجيزة", "Saudi Arabia", placeLabel("AE/DUBAI", "en"), "Giza · Narnia"];
    expect(matchPlaceNames(names).keys).toEqual(["EG/GIZA"]);
    const anywhere = matchPlaceNames(names, { anywhere: true });
    expect(anywhere.keys).toEqual(["EG/GIZA", "SA", "AE/DUBAI"]);
    expect(anywhere.unmatched).toEqual(["Giza · Narnia"]);
  });
});

describe("design", () => {
  it("derives the palette in code and saves the whole draft design system with the current version", async () => {
    const { proposal } = await confirm("set_brand_colors", { primary: "#1f6feb" });
    expect(proposal.card.lines.map((l) => l.key)).toContain("agent.card.design.draftOnly");
    const [sellerId, storeId, saved, version] = vi.mocked(saveStoreDesignSystem).mock.calls[0]!;
    expect([sellerId, storeId, version]).toEqual([SELLER, STORE, 4]);
    expect(saved).toMatchObject({ colors: { background: "#ffffff" }, typography: { headingFont: "Cairo" }, spacing: { borderRadius: 8 }, motion: { reveal: false } });
    expect((saved as { colors: { primary: string } }).colors.primary).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("only allows fonts the storefront loads", async () => {
    await expect(runtime().proposeAction(ctx, "set_store_fonts", { headingFont: "Comic Sans", bodyFont: "Cairo" })).rejects.toMatchObject({ code: "invalid_input" });
    await confirm("set_store_fonts", { headingFont: "Tajawal", bodyFont: "Cairo" });
    expect(vi.mocked(saveStoreDesignSystem).mock.calls[0]![2]).toMatchObject({ typography: { headingFont: "Tajawal", bodyFont: "Cairo" } });
  });

  const saved = () => vi.mocked(saveStoreDesignSystem).mock.calls[0]!;

  it("set_palette merges single colours, lists only what changes, and keeps the rest", async () => {
    const { proposal } = await confirm("set_palette", { primary: "#1F6FEB", background: "#ffffff" });
    expect(proposal.card.lines.map((l) => l.key)).toEqual(["agent.card.design.change.colors.primary", "agent.card.design.draftOnly"]);
    expect(proposal.card.lines[0]!.params).toEqual({ before: "#000000", after: "#1f6feb" });
    expect(saved()[2]).toMatchObject({ colors: { primary: "#1f6feb", background: "#ffffff" }, typography: { headingFont: "Cairo" }, spacing: { borderRadius: 8 }, motion: { reveal: false } });
    expect(saved()[3]).toBe(4);
  });

  it("set_palette warns and goes high risk when text would be hard to read, but does not refuse", async () => {
    const { proposal } = await confirm("set_palette", { foreground: "#f0f0f0" });
    expect(proposal.card.risk).toBe("high");
    expect(proposal.card.lines[0]).toMatchObject({ key: "agent.card.design.lowContrast", params: { foreground: "#f0f0f0", background: "#ffffff" } });
    expect(saved()[2]).toMatchObject({ colors: { foreground: "#f0f0f0" } });
    vi.clearAllMocks();
    const ok = await confirm("set_palette", { foreground: "#111111" });
    expect(ok.proposal.card.risk).toBe("low");
    expect(ok.proposal.card.lines.map((l) => l.key)).not.toContain("agent.card.design.lowContrast");
  });

  it("set_typography merges the scale and the English fonts, and refuses unknown fonts and out-of-range sizes", async () => {
    await confirm("set_typography", { baseFontSize: 18, scaleRatio: 1.25, headingFontEn: "Playfair Display" });
    expect(saved()[2]).toMatchObject({ typography: { headingFont: "Cairo", baseFontSize: 18, scaleRatio: 1.25, headingFontEn: "Playfair Display" } });
    for (const input of [{ headingFontEn: "Comic Sans" }, { baseFontSize: 9 }, { baseFontSize: 33 }, { scaleRatio: 2.5 }, {}]) {
      await expect(runtime().proposeAction(ctx, "set_typography", input)).rejects.toMatchObject({ code: "invalid_input" });
    }
  });

  it("set_layout merges radius, width and the product stage; ranges come from the schema", async () => {
    const { proposal } = await confirm("set_layout", { borderRadius: 16, containerMaxWidth: 1200, productStage: { ratio: "4:5", padding: 12 } });
    expect(proposal.card.lines.map((l) => l.key)).toEqual([
      "agent.card.design.change.layout.borderRadius",
      "agent.card.design.change.layout.containerMaxWidth",
      "agent.card.design.change.productStage.ratio",
      "agent.card.design.change.productStage.padding",
      "agent.card.design.draftOnly",
    ]);
    expect(saved()[2]).toMatchObject({ spacing: { borderRadius: 16, containerMaxWidth: 1200, productStage: { ratio: "4:5", padding: 12 } } });
    for (const input of [{ borderRadius: 65 }, { containerMaxWidth: 100 }, { productStage: { ratio: "16:9" } }, { productStage: { padding: 49 } }]) {
      await expect(runtime().proposeAction(ctx, "set_layout", input)).rejects.toMatchObject({ code: "invalid_input" });
    }
  });

  it("set_motion merges into the stored motion and stores nothing for normal intensity", async () => {
    await confirm("set_motion", { hoverZoom: false, intensity: "expressive", speed: "fast" });
    expect(saved()[2]).toMatchObject({ motion: { reveal: false, hoverZoom: false, intensity: "expressive", speed: "fast" } });
    vi.clearAllMocks();
    await confirm("set_motion", { intensity: "normal" });
    expect((saved()[2] as { motion: Record<string, unknown> }).motion).not.toHaveProperty("intensity");
    await expect(runtime().proposeAction(ctx, "set_motion", { intensity: "wild" })).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("a version conflict is an error and never overwrites", async () => {
    vi.mocked(saveStoreDesignSystem).mockResolvedValueOnce({ success: false, error: "version_conflict" } as never);
    const rt = runtime();
    const proposal = await rt.proposeAction(ctx, "set_layout", { borderRadius: 4 });
    await expect(rt.confirmAction(ctx, proposal.actionId)).rejects.toMatchObject({ code: "tool_failed", details: { reason: "version_conflict" } });
  });

  it("get_design_system returns the motion and the product stage too", async () => {
    tables.storeDesignSystems![0]!.spacing = { borderRadius: 8, productStage: { ratio: "1:1" } };
    const out = await runtime().runRead(ctx, "get_design_system", {});
    expect(out).toMatchObject({ motion: { reveal: false }, productStage: { ratio: "1:1" }, spacing: { borderRadius: 8 }, typography: { headingFont: "Cairo" } });
  });
});

describe("settings", () => {
  it("contact: changes only the given field and keeps the others", async () => {
    await confirm("update_store_contact", { whatsapp: "01111111111" });
    expect(updateStoreSettings).toHaveBeenCalledWith(SELLER, STORE, { contact: { phone: "01000000000", whatsapp: "01111111111", email: "old@shop.com" } });
  });

  it("social: upserts one platform and keeps the rest", async () => {
    await confirm("set_social_link", { platform: "facebook", value: "myshop" });
    const links = vi.mocked(updateStoreSocialLinks).mock.calls[0]![2] as Array<{ platform: string }>;
    expect(links.map((l) => l.platform)).toEqual(["instagram", "facebook"]);
  });

  it("return policy: the card says it is account-wide, and it is saved on the seller row only", async () => {
    const { proposal } = await confirm("set_return_policy", { returnPolicy: "<b>14 days</b> to return" });
    expect(proposal.card.risk).toBe("high");
    expect(proposal.card.lines[0]!.key).toBe("agent.card.settings.returnPolicy.accountWide");
    expect(tables.sellers![0]!.returnPolicy).toBe("14 days to return");
  });
});

describe("shipping and products", () => {
  it("template: names are made in code; replacing zones is a high-risk card", async () => {
    const { getStoreShipping } = await import("@workspace/lib/stores/server");
    vi.mocked(getStoreShipping).mockResolvedValue({ settings: { freeShippingOver: null }, zones: [{ id: "z" }] } as never);
    const { proposal } = await confirm("apply_shipping_template", { template: "egypt_flat", price: 60, replace: true });
    expect(proposal.card.risk).toBe("high");
    expect(applyStoreShippingTemplate).toHaveBeenCalledWith(SELLER, SELLER, STORE, {
      template: "egypt_flat",
      names: [{ nameAr: "كل مصر", nameEn: "All Egypt" }],
      price: 60,
      replace: true,
    });
  });

  it("create product: the publish flag comes from the caller, never the model", async () => {
    const input = { title: { ar: "كوباية", en: "Mug" }, price: 120, images: ["a.jpg"] };
    await expect(runtime().proposeAction(ctx, "create_product", { ...input, publish: true })).rejects.toMatchObject({ code: "invalid_input" });
    await confirm("create_product", input);
    expect(vi.mocked(agentCreateProduct).mock.calls[0]![1]).toMatchObject({ storeId: STORE, publish: false, price: 120 });
    await confirm("create_product", input, { ...ctx, publishProducts: true });
    expect(vi.mocked(agentCreateProduct).mock.calls[1]![1]).toMatchObject({ publish: true });
  });

  it("a product going live lets a new store go live, except inside a builder run", async () => {
    const PRODUCT = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    // A draft product never asks.
    await confirm("create_product", { title: { ar: "كوباية", en: "Mug" }, price: 120, images: ["a.jpg"] });
    expect(publishNewStoreIfReady).not.toHaveBeenCalled();

    await confirm("set_product_status", { productId: PRODUCT, status: "active" });
    expect(publishNewStoreIfReady).toHaveBeenCalledExactlyOnceWith(SELLER, STORE, SELLER);

    vi.mocked(publishNewStoreIfReady).mockClear();
    await confirm("set_product_status", { productId: PRODUCT, status: "active" }, { ...ctx, source: "builder" });
    expect(publishNewStoreIfReady).not.toHaveBeenCalled();
  });
});
