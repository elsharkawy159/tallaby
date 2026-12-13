import { beforeEach, describe, expect, it, vi } from "vitest";
import { editStoreImage } from "@workspace/lib/media/image-edit";
import { ownMediaAsset } from "@workspace/lib/media/own-media";
import { getStoreHeroBannerSlots, setStoreHeroBanners } from "@workspace/lib/stores/hero-banners/server";
import { updateStoreSettings } from "@workspace/lib/stores/server";
import { InMemoryPendingStore } from "./pending";
import { createAgentRegistry } from "./registry";
import { createAgentRuntime } from "./runtime";
import { InMemoryReadCap } from "./services.server";
import { storeMediaPathOf } from "./skills/brand";
import { resetTables } from "./test/fake-db";
import type { AgentContext } from "./types";

/**
 * The brand skill (F-142l): logo, favicon and banners from the store's own
 * media, edited by code, live at once. Media, image edits and the banner list
 * are spies (test/setup.ts); the store row is the fake database.
 */

const SELLER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const STORE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const OTHER_SELLER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OTHER_STORE = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const BASE = "https://proj.supabase.co";
const OBJ = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const OBJ2 = "ffffffff-ffff-4fff-8fff-ffffffffffff";
const PATH = `${SELLER}/${STORE}/${OBJ}.png`;
const url = (path: string) => `${BASE}/storage/v1/object/public/store-media/${path}`;
const out = (name: string, width = 800) => ({ path: `${SELLER}/${STORE}/${name}.webp`, url: url(`${SELLER}/${STORE}/${name}.webp`), width, height: width });

const ctx: AgentContext = { sellerId: SELLER, storeId: STORE, locale: "en", source: "in_app" };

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

/** ownMediaAsset as the lib behaves: only this seller's folder, this store or shared. */
const ownOnly = async (sellerId: string, storeId: string, path: string) =>
  path.startsWith(`${sellerId}/${storeId}/`) || path.startsWith(`${sellerId}/shared/`) ? { path, url: url(path), mimeType: "image/png", filename: "a.png" } : null;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.NEXT_PUBLIC_SUPABASE_URL = BASE;
  vi.mocked(ownMediaAsset).mockImplementation(ownOnly);
  resetTables({
    stores: [{ id: STORE, sellerId: SELLER, status: "active", deletedAt: null, subdomain: "shop", settings: {}, logoUrl: null, faviconUrl: null }],
  });
});

describe("storeMediaPathOf", () => {
  it("takes a media path or its public link, nothing else", () => {
    expect(storeMediaPathOf(PATH, BASE)).toBe(PATH);
    expect(storeMediaPathOf(`${url(PATH)}?v=1`, BASE)).toBe(PATH);
    expect(storeMediaPathOf("https://evil.com/a.png", BASE)).toBeNull();
    expect(storeMediaPathOf(`${BASE}/storage/v1/object/public/sellers/logos/a.png`, BASE)).toBeNull();
    expect(storeMediaPathOf("../../etc/passwd", BASE)).toBeNull();
  });
});

describe("get_brand", () => {
  it("reads the logo, icon and banner list of this store only", async () => {
    vi.mocked(getStoreHeroBannerSlots).mockResolvedValue({ kind: "carousel", banners: ["https://x.com/a.jpg"] });
    const read = await runtime().runRead(ctx, "get_brand", {});
    expect(read).toMatchObject({ logoUrl: null, faviconUrl: null, banners: { kind: "carousel", list: ["https://x.com/a.jpg"], max: 8 } });
    expect(vi.mocked(getStoreHeroBannerSlots)).toHaveBeenCalledWith(SELLER, STORE);
  });
});

describe("set_logo", () => {
  it("saves the edited copy through updateStoreSettings, with before/after photos on the card", async () => {
    vi.mocked(editStoreImage).mockResolvedValue({ ok: true, outputs: [out("logo")] });
    const { proposal, result } = await confirm("set_logo", { mediaPath: url(PATH), trim: true });
    expect(proposal.card.lines.map((l) => l.key)).toEqual([
      "agent.card.brand.none",
      "agent.card.brand.after",
      "agent.card.brand.logo.trim",
      "agent.card.brand.liveNow",
    ]);
    expect(proposal.card.lines[1]!.image).toBe(url(PATH));
    expect(proposal.card.risk).toBe("low");
    expect(vi.mocked(editStoreImage).mock.calls[0]).toEqual([SELLER, STORE, PATH, [{ kind: "trim" }, { kind: "resize", maxSide: 1024 }]]);
    expect(vi.mocked(updateStoreSettings)).toHaveBeenCalledWith(SELLER, STORE, { logoUrl: out("logo").url });
    expect(result.result).toMatchObject({ logoUrl: out("logo").url });
  });

  it("is high risk when it replaces a logo, and shows the old one", async () => {
    resetTables({ stores: [{ id: STORE, sellerId: SELLER, status: "active", deletedAt: null, subdomain: "shop", settings: {}, logoUrl: "https://cdn.x/old.png", faviconUrl: null }] });
    const proposal = await runtime().proposeAction(ctx, "set_logo", { mediaPath: PATH });
    expect(proposal.card.risk).toBe("high");
    expect(proposal.card.lines[0]).toEqual({ key: "agent.card.brand.before", image: "https://cdn.x/old.png" });
  });

  it("refuses another seller's or another store's photo, or a web link, before any read", async () => {
    for (const ref of [`${OTHER_SELLER}/${STORE}/${OBJ}.png`, `${SELLER}/${OTHER_STORE}/${OBJ}.png`, "https://evil.com/logo.png"]) {
      await expect(runtime().proposeAction(ctx, "set_logo", { mediaPath: ref })).rejects.toMatchObject({ code: "not_found" });
    }
    expect(editStoreImage).not.toHaveBeenCalled();
    expect(updateStoreSettings).not.toHaveBeenCalled();
  });

  it("writes nothing when the edit refuses the photo (huge or animated)", async () => {
    vi.mocked(editStoreImage).mockResolvedValue({ ok: false, error: "too_large" });
    const rt = runtime();
    const proposal = await rt.proposeAction(ctx, "set_logo", { mediaPath: PATH });
    await expect(rt.confirmAction(ctx, proposal.actionId)).rejects.toMatchObject({ code: "invalid_input" });
    expect(updateStoreSettings).not.toHaveBeenCalled();
  });
});

describe("set_favicon", () => {
  it("builds the icon set from the current logo and saves the 512 px PNG", async () => {
    const logoPath = `${SELLER}/${STORE}/${OBJ2}.webp`;
    resetTables({ stores: [{ id: STORE, sellerId: SELLER, status: "active", deletedAt: null, subdomain: "shop", settings: {}, logoUrl: url(logoPath), faviconUrl: null }] });
    vi.mocked(editStoreImage).mockResolvedValue({ ok: true, outputs: [out("f32", 32), out("f180", 180), out("f512", 512)] });
    const { proposal } = await confirm("set_favicon", {});
    expect(proposal.card.lines.map((l) => l.key)).toContain("agent.card.brand.favicon.fromLogo");
    expect(vi.mocked(editStoreImage).mock.calls[0]).toEqual([SELLER, STORE, logoPath, [{ kind: "trim" }, { kind: "favicon" }]]);
    expect(vi.mocked(updateStoreSettings)).toHaveBeenCalledWith(SELLER, STORE, { faviconUrl: out("f512", 512).url });
  });

  it("asks for a photo when there is no logo, or the logo isn't in this store's media", async () => {
    await expect(runtime().proposeAction(ctx, "set_favicon", {})).rejects.toMatchObject({ code: "invalid_input", details: { reason: "no_logo" } });
    resetTables({ stores: [{ id: STORE, sellerId: SELLER, status: "active", deletedAt: null, subdomain: "shop", settings: {}, logoUrl: "https://cdn.x/old.png", faviconUrl: null }] });
    await expect(runtime().proposeAction(ctx, "set_favicon", {})).rejects.toMatchObject({ code: "invalid_input", details: { reason: "logo_not_in_media" } });
  });
});

describe("set_banner", () => {
  const banners = (n: number) => Array.from({ length: n }, (_, i) => `https://x.com/${i}.jpg`);

  it("adds a photo at the end, or at a position", async () => {
    vi.mocked(getStoreHeroBannerSlots).mockResolvedValue({ kind: "carousel", banners: banners(2) });
    const { proposal } = await confirm("set_banner", { action: "add", mediaPath: PATH });
    expect(proposal.card.risk).toBe("low");
    expect(vi.mocked(setStoreHeroBanners).mock.calls[0]).toEqual([SELLER, STORE, [...banners(2), url(PATH)]]);
    await confirm("set_banner", { action: "add", mediaPath: PATH, position: 0 });
    expect(vi.mocked(setStoreHeroBanners).mock.calls[1]![2]).toEqual([url(PATH), ...banners(2)]);
  });

  it("replaces one with a cropped copy, and removes one (high risk)", async () => {
    vi.mocked(getStoreHeroBannerSlots).mockResolvedValue({ kind: "carousel", banners: banners(3) });
    vi.mocked(editStoreImage).mockResolvedValue({ ok: true, outputs: [out("wide")] });
    const replaced = await confirm("set_banner", { action: "replace", mediaPath: PATH, position: 1, crop: "21:9" });
    expect(replaced.proposal.card.risk).toBe("high");
    expect(replaced.proposal.card.lines[0]).toEqual({ key: "agent.card.brand.before", image: banners(3)[1] });
    expect(vi.mocked(editStoreImage).mock.calls[0]![3]).toEqual([{ kind: "crop", ratio: "21:9" }]);
    expect(vi.mocked(setStoreHeroBanners).mock.calls[0]![2]).toEqual([banners(3)[0], out("wide").url, banners(3)[2]]);
    await confirm("set_banner", { action: "remove", position: 0 });
    expect(vi.mocked(setStoreHeroBanners).mock.calls[1]![2]).toEqual(banners(3).slice(1));
  });

  it("refuses a ninth banner instead of trimming the list", async () => {
    vi.mocked(getStoreHeroBannerSlots).mockResolvedValue({ kind: "carousel", banners: banners(8) });
    await expect(runtime().proposeAction(ctx, "set_banner", { action: "add", mediaPath: PATH })).rejects.toMatchObject({
      code: "invalid_input",
      details: { reason: "banner_limit" },
    });
    expect(setStoreHeroBanners).not.toHaveBeenCalled();
  });

  it("re-checks the list on confirm: one added meanwhile still can't make nine", async () => {
    vi.mocked(getStoreHeroBannerSlots).mockResolvedValueOnce({ kind: "carousel", banners: banners(7) }).mockResolvedValue({ kind: "carousel", banners: banners(8) });
    const rt = runtime();
    const proposal = await rt.proposeAction(ctx, "set_banner", { action: "add", mediaPath: PATH });
    await expect(rt.confirmAction(ctx, proposal.actionId)).rejects.toMatchObject({ details: { reason: "banner_limit" } });
    expect(setStoreHeroBanners).not.toHaveBeenCalled();
  });

  it("only replaces on a fixed hero, never removes the last banner, and needs a hero with photos", async () => {
    vi.mocked(getStoreHeroBannerSlots).mockResolvedValue({ kind: "fixed", banners: banners(1) });
    await expect(runtime().proposeAction(ctx, "set_banner", { action: "add", mediaPath: PATH })).rejects.toMatchObject({ details: { reason: "fixed_hero" } });
    vi.mocked(getStoreHeroBannerSlots).mockResolvedValue({ kind: "carousel", banners: banners(1) });
    await expect(runtime().proposeAction(ctx, "set_banner", { action: "remove", position: 0 })).rejects.toMatchObject({ details: { reason: "last_banner" } });
    await expect(runtime().proposeAction(ctx, "set_banner", { action: "replace", mediaPath: PATH, position: 3 })).rejects.toMatchObject({
      details: { reason: "no_banner_at_position" },
    });
    vi.mocked(getStoreHeroBannerSlots).mockResolvedValue(null);
    await expect(runtime().proposeAction(ctx, "set_banner", { action: "replace", mediaPath: PATH })).rejects.toMatchObject({ details: { reason: "no_hero_photos" } });
  });

  it("refuses a foreign photo as not_found", async () => {
    vi.mocked(getStoreHeroBannerSlots).mockResolvedValue({ kind: "carousel", banners: banners(2) });
    await expect(runtime().proposeAction(ctx, "set_banner", { action: "add", mediaPath: `${OTHER_SELLER}/shared/${OBJ}.png` })).rejects.toMatchObject({ code: "not_found" });
    expect(getStoreHeroBannerSlots).not.toHaveBeenCalled();
  });
});
