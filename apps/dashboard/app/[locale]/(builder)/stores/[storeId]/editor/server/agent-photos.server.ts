import { cleanPhotoQuery, photoSectionOf, isPhotoRequest, pickedCategories, sectionCategoryPick, type AgentCategory, type AgentPhotoAsk } from "@workspace/store-sections/agent-server";
import type { SectionInstance } from "@workspace/store-sections";
import type { StaffPermission } from "@workspace/lib/staff";
import type { AiPhotoCard, AiPhotoItem } from "@workspace/store-editor/lib/ai-photos.lib";
import { loadCategoryNodes } from "@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/taxonomy-shared.server";
import { pexelsConfigured, searchPexels } from "@/lib/stock-photos/pexels.server";
import { cleanQuery, type StockPhoto } from "@/lib/stock-photos/stock-photos.lib";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import type { AgentMediaImage } from "./agent-images.server";

/**
 * Photos to tap in the editor's AI chats (F-142, owner 2026-12-25): the
 * categories a turn may name, and the card made of the places it asked for.
 * Server only; the store is already checked against the session seller. No AI
 * call here: a stock search is public data, cached for a day.
 */

export const PHOTOS_PER_PLACE = 6;
/** The searches run beside each other; a slow one leaves its place with "Upload your photo" only. */
const SEARCH_TIMEOUT_MS = 4_000;

/** Changing a category's photo is an edit of the store's categories (the Categories page's own permission). */
export const CATEGORY_PHOTO_PERMISSION: StaffPermission = "products.manage";
/** Copying a stock photo into the store's media (the Explore tab's own permission). */
const STOCK_PHOTO_PERMISSION: StaffPermission = "media.manage";

/**
 * This store's categories that these sections draw, in the order they show,
 * for the prompt; none when no section draws any. Read by seller AND store.
 * Never throws: without them the turn just can't offer category photos.
 */
export async function photoCategories(sellerId: string, storeId: string, sections: readonly SectionInstance[]): Promise<AgentCategory[]> {
  const pick = sections.map(sectionCategoryPick).find((p) => p !== null);
  if (!pick) return [];
  try {
    const nodes = await loadCategoryNodes({ sellerId, storeId, catalogSplit: await isSwitchOn("stores_catalog_split") });
    return pickedCategories(pick, nodes).map(({ id, name, nameAr }) => ({ id, name, nameAr }));
  } catch {
    console.error("[agent-photos] categories failed", { storeId });
    return [];
  }
}

export { isPhotoRequest, photoSectionOf };

/**
 * A section's own photo the model gave no search for: what the store sells, by
 * the English names of its main categories (one per place, in turn). The
 * section's name is no search ("Hero" finds superheroes). A category keeps
 * none: another category's photos would be wrong on it. Never throws.
 */
async function withQueries(sellerId: string, storeId: string, asks: readonly AgentPhotoAsk[]): Promise<readonly AgentPhotoAsk[]> {
  const missing = (ask: AgentPhotoAsk) => !ask.query && ask.slot.kind !== "category";
  if (!asks.some(missing)) return asks;
  try {
    const nodes = await loadCategoryNodes({ sellerId, storeId, catalogSplit: await isSwitchOn("stores_catalog_split") });
    const names = nodes.filter((n) => n.parentId === null).map((n) => cleanPhotoQuery(n.name)).filter(Boolean);
    return names.length ? asks.map((ask, i) => (missing(ask) ? { ...ask, query: names[i % names.length]! } : ask)) : asks;
  } catch {
    return asks;
  }
}

async function search(query: string): Promise<StockPhoto[]> {
  const q = cleanQuery(query).toLowerCase();
  if (!q) return [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<StockPhoto[]>((resolve) => (timer = setTimeout(() => resolve([]), SEARCH_TIMEOUT_MS)));
  const found = Promise.resolve()
    .then(() => searchPexels(q, 1))
    .then((page) => page.photos)
    .catch(() => []);
  return Promise.race([found, late]).finally(() => clearTimeout(timer));
}

/**
 * The card for the places a turn asked for: each with up to 6 stock photos no
 * other place shows, and for a category first the photos the seller attached
 * (an op can't put those on a category). A search that fails, or no Pexels
 * key, leaves the upload button. Null when this person may change none of the
 * places. Never throws.
 */
export async function photoCard(input: {
  sellerId: string;
  storeId: string;
  asks: readonly AgentPhotoAsk[];
  part: AiPhotoCard["part"];
  pageId: string | null;
  attached: readonly AgentMediaImage[];
  permissions: readonly StaffPermission[];
}): Promise<AiPhotoCard | null> {
  const allowed = input.asks.filter((ask) => ask.slot.kind !== "category" || input.permissions.includes(CATEGORY_PHOTO_PERMISSION));
  if (!allowed.length) return null;
  const stock = pexelsConfigured() && input.permissions.includes(STOCK_PHOTO_PERMISSION);
  const asks = stock ? await withQueries(input.sellerId, input.storeId, allowed) : allowed;
  const found = await Promise.all(asks.map((ask) => (stock ? search(ask.query) : Promise.resolve([]))));
  const used = new Set<string>();
  const places = asks.map((ask, i) => {
    const own: AiPhotoItem[] = ask.slot.kind === "category" ? input.attached.map(({ path, src }) => ({ kind: "media", path, thumbUrl: src })) : [];
    const photos: AiPhotoItem[] = found[i]!
      .filter((photo) => !used.has(photo.id))
      .slice(0, PHOTOS_PER_PLACE)
      .map(({ id, thumbUrl, alt, photographer, pageUrl }) => ({ kind: "stock", id, thumbUrl, alt: alt.slice(0, 200), photographer: photographer.slice(0, 100), pageUrl }));
    for (const photo of photos) if (photo.kind === "stock") used.add(photo.id);
    return { slot: ask.slot, label: ask.label, photos: [...own, ...photos] };
  });
  return { part: input.part, pageId: input.pageId, places };
}
