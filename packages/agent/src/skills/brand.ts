import { z } from "zod";
import { invalidateStorefront } from "@workspace/cache/invalidate";
import { and, db, eq, isNull, stores } from "@workspace/db";
import { mediaPublicUrl, parseMediaPath } from "@workspace/lib/media";
import { CROP_RATIOS, editStoreImage, type CropRatio, type EditStoreImageResult, type ImageEditOp } from "@workspace/lib/media/image-edit";
import { ownMediaAsset } from "@workspace/lib/media/own-media";
import { getStoreHeroBannerSlots, setStoreHeroBanners } from "@workspace/lib/stores/hero-banners/server";
import { updateStoreSettings } from "@workspace/lib/stores/server";
import { MAX_HERO_BANNERS } from "@workspace/store-sections/hero-banners";
import { requireOwnedStore } from "../guards.server";
import { AgentError, type AgentContext, type AgentTool, type ConfirmLine, type Skill } from "../types";

/**
 * Brand skill (spec §5.2, F-142l): the logo, the favicon and the home banners
 * from photos the seller uploaded in the chat or has in this store's media
 * library. No image generation: crop, trim and resize are code
 * (`editStoreImage`), and every edit is a new media file (the original stays).
 * These go live at once, like Website › Design (logo and favicon through
 * `updateStoreSettings`, banners through `setStoreHeroBanners`), and the
 * cards say so. Media comes in only as a path (or its public link) that
 * `ownMediaAsset` finds in this seller's and store's library (rule 5);
 * anything else is `not_found` before any read. Chat uploads and the media
 * library take raster photos only (no SVG), so there is no SVG path here.
 */

/** A logo is stored at most this many px on its longest side (never enlarged). */
const LOGO_MAX_SIDE = 1024;
/**
 * The favicon file `faviconUrl` points at: the storefront uses that one URL as
 * the tab icon and draws the store app's 180/192/512 px icons from it
 * (apps/ecommerce app-icon route), so the 512 px PNG of the set. The 32 and
 * 180 px files stay in the media library.
 */
const FAVICON_SIDE = 512;

type MediaRef = { path: string; url: string; mimeType: string };

export type BrandSkillDeps = {
  /** Crop / trim / resize a media photo into new media files (default: `editStoreImage`). */
  editImage?: (sellerId: string, storeId: string, mediaPath: string, ops: ImageEditOp[]) => Promise<EditStoreImageResult>;
  /** This seller's and store's recorded media at a path, or null (default: `ownMediaAsset`). */
  resolveMedia?: (sellerId: string, storeId: string, path: string) => Promise<MediaRef | null>;
};

const supabaseUrl = () => (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");

/** A store-media path, given as the path or its public link; null for anything else (another bucket, the web). */
export function storeMediaPathOf(ref: string, base = supabaseUrl()): string | null {
  const value = ref.trim();
  if (parseMediaPath(value)) return value;
  const prefix = base ? mediaPublicUrl(base, "") : null;
  if (!prefix || !value.startsWith(prefix)) return null;
  const rest = value.slice(prefix.length).split(/[?#]/)[0]!;
  return parseMediaPath(rest) ? rest : null;
}

const CROP_KEYS = Object.keys(CROP_RATIOS) as [CropRatio, ...CropRatio[]];
const mediaRef = z.string().trim().min(1).max(2048);

const getInput = z.object({}).strict();
const logoInput = z.object({ mediaPath: mediaRef, trim: z.boolean().optional() }).strict();
const faviconInput = z.object({ mediaPath: mediaRef.optional() }).strict();
const bannerInput = z
  .object({
    mediaPath: mediaRef.optional(),
    action: z.enum(["add", "replace", "remove"]),
    position: z.number().int().min(0).max(MAX_HERO_BANNERS - 1).optional(),
    crop: z.enum(CROP_KEYS).optional(),
  })
  .strict()
  .refine((v) => (v.action === "remove" ? v.mediaPath === undefined && v.position !== undefined : v.mediaPath !== undefined), "add and replace need mediaPath; remove needs position and no mediaPath");

type BannerInput = z.infer<typeof bannerInput>;

/** A clear refusal the model can repeat to the seller; nothing was written. */
const refuse = (reason: string, message: string): never => {
  throw new AgentError("invalid_input", message, { reason });
};

/** A before/after line with its photo (the card shows https photos only); "none yet" when there is no photo. */
const imageLine = (key: string, url: string | null | undefined): ConfirmLine => (url ? { key, image: url } : { key: "agent.card.brand.none" });

export function brandSkill(deps: BrandSkillDeps = {}): Skill {
  const editImage = deps.editImage ?? editStoreImage;
  const resolveMedia = deps.resolveMedia ?? ownMediaAsset;

  /** The store's own photo for `ref`, or not_found (another seller's or store's, made up, or not a photo). */
  async function ownPhoto(ctx: AgentContext, ref: string): Promise<MediaRef> {
    const path = storeMediaPathOf(ref);
    const media = path ? await resolveMedia(ctx.sellerId, ctx.storeId, path) : null;
    if (!media) throw new AgentError("not_found", "That photo isn't in this store's media. Use a photo the seller attached or one from the store's media.");
    if (!media.mimeType.startsWith("image/") || media.mimeType === "image/svg+xml") refuse("unsupported", "Only a JPEG, PNG or WebP photo can be used.");
    return media;
  }

  async function edited(ctx: AgentContext, media: MediaRef, ops: ImageEditOp[]) {
    const result = await editImage(ctx.sellerId, ctx.storeId, media.path, ops);
    if (result.ok) return result.outputs;
    if (result.error === "not_found") throw new AgentError("not_found", "That photo isn't in this store's media.");
    if (result.error === "too_large") return refuse("too_large", "The photo is too big (over 24 megapixels or 5 MB).");
    if (result.error === "unsupported") return refuse("unsupported", "This photo can't be used (moving pictures and broken files can't).");
    throw new AgentError("tool_failed", "The photo could not be saved. Try again.");
  }

  async function brandUrls(ctx: AgentContext) {
    const [row] = await db
      .select({ logoUrl: stores.logoUrl, faviconUrl: stores.faviconUrl })
      .from(stores)
      .where(and(eq(stores.id, ctx.storeId), eq(stores.sellerId, ctx.sellerId), isNull(stores.deletedAt)))
      .limit(1);
    if (!row) throw new AgentError("not_found", "Store not found.");
    return row;
  }

  const settingsRefused = (error: string): never => {
    if (error === "not_found") throw new AgentError("not_found");
    if (error === "store_read_only") throw new AgentError("store_read_only");
    throw new AgentError("invalid_input", `Refused: ${error}.`, { reason: error });
  };

  /** Undo of the logo or tab icon: the old one back, while the new one is still in place. */
  const undoUrl = (field: "logoUrl" | "faviconUrl") => async (ctx: AgentContext, saved: Record<string, unknown>) => {
    const store = await requireOwnedStore(ctx, { forWrite: true });
    if ((await brandUrls(ctx))[field] !== saved.after) throw new AgentError("changed_since", "It was changed after this.");
    const result = await updateStoreSettings(ctx.sellerId, ctx.storeId, { [field]: (saved.before as string | null) ?? null });
    if (!result.success) return settingsRefused(result.error);
    return { data: { restored: true }, invalidation: invalidateStorefront([store.subdomain]) };
  };

  /** The favicon's source: the given photo, else the current logo when it is in this store's media. */
  async function faviconSource(ctx: AgentContext, mediaPath: string | undefined): Promise<{ media: MediaRef; fromLogo: boolean }> {
    if (mediaPath) return { media: await ownPhoto(ctx, mediaPath), fromLogo: false };
    const { logoUrl } = await brandUrls(ctx);
    if (!logoUrl) return refuse("no_logo", "The store has no logo yet. Ask for a photo to use as the icon.");
    const path = storeMediaPathOf(logoUrl);
    const media = path ? await resolveMedia(ctx.sellerId, ctx.storeId, path) : null;
    if (!media) return refuse("logo_not_in_media", "The current logo isn't in this store's media. Ask the seller to attach the logo in the chat.");
    return { media, fromLogo: true };
  }

  /** Where the change lands in the banner list as Website › Design shows it now. Checked on the card and again on confirm. */
  async function bannerPlan(ctx: AgentContext, input: BannerInput) {
    const slots = await getStoreHeroBannerSlots(ctx.sellerId, ctx.storeId);
    if (!slots) return refuse("no_hero_photos", "The home page has no banner photos to change (its first section has no photo hero).");
    const list = slots.banners;
    if (input.action !== "replace" && slots.kind === "fixed") {
      refuse("fixed_hero", `This home banner has a fixed number of photos (${list.length}): a photo can only be replaced.`);
    }
    if (input.action === "add") {
      if (list.length >= MAX_HERO_BANNERS) refuse("banner_limit", `The banner list is full (${MAX_HERO_BANNERS}). Remove or replace one first.`);
      return { list, index: Math.min(input.position ?? list.length, list.length) };
    }
    const index = input.position ?? 0;
    if (index >= list.length) refuse("no_banner_at_position", `There are only ${list.length} banners (positions 0 to ${list.length - 1}).`);
    if (input.action === "remove" && list.length <= 1) refuse("last_banner", "The last banner can't be removed; replace it instead.");
    return { list, index };
  }

  const liveNow: ConfirmLine = { key: "agent.card.brand.liveNow" };

  const getBrand: AgentTool<z.infer<typeof getInput>> = {
    name: "get_brand",
    skill: "brand",
    description: "The store's logo, tab icon and home banner photos (in order, positions from 0).",
    input: getInput,
    kind: "read",
    credits: 0,
    run: async (ctx) => {
      await requireOwnedStore(ctx, { forWrite: false });
      const [{ logoUrl, faviconUrl }, slots] = await Promise.all([brandUrls(ctx), getStoreHeroBannerSlots(ctx.sellerId, ctx.storeId)]);
      return {
        data: {
          logoUrl,
          faviconUrl,
          banners: slots ? { kind: slots.kind, list: slots.banners, max: slots.kind === "carousel" ? MAX_HERO_BANNERS : slots.banners.length } : null,
        },
      };
    },
  };

  const setLogo: AgentTool<z.infer<typeof logoInput>> = {
    name: "set_logo",
    skill: "brand",
    description: "Make a photo the store's logo (from the seller's chat photos or the store's media). trim: cut a plain border around it.",
    input: logoInput,
    kind: "write",
    credits: 1,
    autonomy: () => "auto",
    undo: undoUrl("logoUrl"),
    preview: async (ctx, input) => {
      const media = await ownPhoto(ctx, input.mediaPath);
      const { logoUrl } = await brandUrls(ctx);
      return {
        title: "agent.card.brand.logo.title",
        lines: [
          imageLine("agent.card.brand.before", logoUrl),
          imageLine("agent.card.brand.after", media.url),
          ...(input.trim ? [{ key: "agent.card.brand.logo.trim" }] : []),
          liveNow,
        ],
        risk: logoUrl ? "high" : "low",
      };
    },
    run: async (ctx, input) => {
      const store = await requireOwnedStore(ctx, { forWrite: true });
      const media = await ownPhoto(ctx, input.mediaPath);
      const before = (await brandUrls(ctx)).logoUrl;
      const [logo] = await edited(ctx, media, [...(input.trim ? [{ kind: "trim" as const }] : []), { kind: "resize", maxSide: LOGO_MAX_SIDE }]);
      if (!logo) throw new AgentError("tool_failed");
      const result = await updateStoreSettings(ctx.sellerId, ctx.storeId, { logoUrl: logo.url });
      if (!result.success) return settingsRefused(result.error);
      return { data: { logoUrl: logo.url }, invalidation: invalidateStorefront([store.subdomain]), resultRef: { from: media.path, logo: logo.path }, undo: { before, after: logo.url } };
    },
  };

  const setFavicon: AgentTool<z.infer<typeof faviconInput>> = {
    name: "set_favicon",
    skill: "brand",
    description: "Set the browser tab icon from a photo, or from the current logo when no photo is given.",
    input: faviconInput,
    kind: "write",
    credits: 1,
    autonomy: () => "auto",
    undo: undoUrl("faviconUrl"),
    preview: async (ctx, input) => {
      const { media, fromLogo } = await faviconSource(ctx, input.mediaPath);
      const { faviconUrl } = await brandUrls(ctx);
      return {
        title: "agent.card.brand.favicon.title",
        lines: [
          imageLine("agent.card.brand.before", faviconUrl),
          imageLine("agent.card.brand.after", media.url),
          ...(fromLogo ? [{ key: "agent.card.brand.favicon.fromLogo" }] : []),
          liveNow,
        ],
        risk: faviconUrl ? "high" : "low",
      };
    },
    run: async (ctx, input) => {
      const store = await requireOwnedStore(ctx, { forWrite: true });
      const { media } = await faviconSource(ctx, input.mediaPath);
      const before = (await brandUrls(ctx)).faviconUrl;
      const outputs = await edited(ctx, media, [{ kind: "trim" }, { kind: "favicon" }]);
      const icon = outputs.find((o) => o.width === FAVICON_SIDE);
      if (!icon) throw new AgentError("tool_failed");
      const result = await updateStoreSettings(ctx.sellerId, ctx.storeId, { faviconUrl: icon.url });
      if (!result.success) return settingsRefused(result.error);
      return {
        data: { faviconUrl: icon.url },
        invalidation: invalidateStorefront([store.subdomain]),
        resultRef: { from: media.path, files: outputs.map((o) => o.path) },
        undo: { before, after: icon.url },
      };
    },
  };

  const setBanner: AgentTool<BannerInput> = {
    name: "set_banner",
    skill: "brand",
    description: `Add, replace or remove one home banner photo. position is 0-based; at most ${MAX_HERO_BANNERS} banners. crop: cut the photo to a ratio first.`,
    input: bannerInput,
    kind: "write",
    credits: 1,
    autonomy: () => "auto",
    undo: async (ctx, saved) => {
      await requireOwnedStore(ctx, { forWrite: true });
      const { before, after } = saved as Record<"before" | "after", string[]>;
      const slots = await getStoreHeroBannerSlots(ctx.sellerId, ctx.storeId);
      if (!slots || JSON.stringify(slots.banners) !== JSON.stringify(after)) throw new AgentError("changed_since", "The banners were changed after this.");
      const result = await setStoreHeroBanners(ctx.sellerId, ctx.storeId, before);
      if (!result.success) return settingsRefused(result.error);
      return { data: { banners: result.data.banners }, invalidation: result.data.invalidation };
    },
    preview: async (ctx, input) => {
      const media = input.mediaPath ? await ownPhoto(ctx, input.mediaPath) : null;
      const { list, index } = await bannerPlan(ctx, input);
      const title =
        input.action === "add" ? "agent.card.brand.banner.add" : input.action === "replace" ? "agent.card.brand.banner.replace" : "agent.card.brand.banner.remove";
      return {
        title,
        params: { position: index + 1 },
        lines: [
          ...(input.action !== "add" ? [imageLine("agent.card.brand.before", list[index])] : []),
          ...(media ? [imageLine("agent.card.brand.after", media.url)] : []),
          ...(input.crop ? [{ key: "agent.card.brand.banner.crop", params: { ratio: input.crop } }] : []),
          { key: "agent.card.brand.banner.count", params: { count: input.action === "add" ? list.length + 1 : input.action === "remove" ? list.length - 1 : list.length } },
          liveNow,
        ],
        risk: input.action === "add" ? "low" : "high",
      };
    },
    run: async (ctx, input) => {
      await requireOwnedStore(ctx, { forWrite: true });
      const media = input.mediaPath ? await ownPhoto(ctx, input.mediaPath) : null;
      const { list, index } = await bannerPlan(ctx, input);
      let src: string | null = media?.url ?? null;
      if (media && input.crop) {
        const [cropped] = await edited(ctx, media, [{ kind: "crop", ratio: input.crop }]);
        src = cropped?.url ?? null;
      }
      const next = [...list];
      if (input.action === "remove") next.splice(index, 1);
      else if (!src) throw new AgentError("tool_failed");
      else if (input.action === "add") next.splice(index, 0, src);
      else next[index] = src;
      const result = await setStoreHeroBanners(ctx.sellerId, ctx.storeId, next);
      if (!result.success) return settingsRefused(result.error);
      return {
        data: { banners: result.data.banners },
        invalidation: result.data.invalidation,
        undo: { before: list, after: result.data.banners },
        resultRef: { action: input.action, position: index, count: next.length, ...(media && { from: media.path }) },
      };
    },
  };

  return {
    id: "brand",
    summary: "The logo, the browser tab icon and the home banner photos, from the seller's own photos.",
    pages: [],
    rules: BRAND_RULES,
    tools: [getBrand, setLogo, setFavicon, setBanner],
  };
}

const BRAND_RULES = `Skill: brand. You set one store's logo, browser tab icon (favicon) and home banner photos.
- Use only photos the seller attached in this chat or named from the store's media, by their exact path or link. Never invent one.
- You don't draw or generate images. You can trim a plain border, crop a banner to a ratio (1:1, 4:5, 3:4, 16:9, 21:9, 3:1) and resize, in code.
- Without a photo, set_favicon uses the current logo.
- Banners: positions start at 0; at most ${MAX_HERO_BANNERS}. When the list is full, say so; don't drop one unless the seller asks.
- These changes go live on the store at once, without Publish. Say so.
- Writes are proposals: the seller sees a card with the photos and confirms. Say what you proposed in one short line.`;
