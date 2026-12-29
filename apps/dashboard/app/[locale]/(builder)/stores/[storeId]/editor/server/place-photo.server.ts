"use server";

import { z } from "zod";
import { and, db, eq, sellerProductCategories, sql } from "@workspace/db";
import { taxonomyInStore } from "@workspace/lib/stores/scope/server";
import type { AiPhotoError } from "@workspace/store-editor/lib/ai-photos.lib";
import { invalidateTaxonomy, requireTaxonomyStore, type TaxonomyContext } from "@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/taxonomy-shared.server";
import { TAXONOMY_PAGE_HREF } from "@/app/[locale]/(main)/stores/[storeId]/products/categories-brands/categories-brands.lib";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { DRAG_DROP_AI_AVAILABLE, EDIT_WITH_AI_AVAILABLE } from "../editor-entry.lib";
import { verifyEditWithAiAttachments } from "../ai/server/edit-with-ai-files.server";
import { importStockPhoto } from "./explore.server";

/**
 * A photo tapped on an AI reply's photo card (F-142, owner 2026-12-25). It is
 * put in this store's media (a stock photo is copied by its id, the way the
 * Explore tab does; an upload must already be there) and its address goes back
 * to the editor, which puts it in the draft as one undo step. For a category
 * the photo is saved on the category here, so it shows on the store at once.
 *
 * Never a link from the browser: a Pexels id or a path of this seller's and
 * store's own folder. Free, no AI call. Logs ids only.
 */

const photoSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("stock"), id: z.string().regex(/^\d{1,12}$/) }).strict(),
  z.object({ kind: z.literal("media"), path: z.string().min(1).max(200) }).strict(),
]);
const inputSchema = z.object({ photo: photoSchema, categoryId: z.uuid().optional() }).strict();

type PlaceResult = { success: true; data: { src: string; alt: string } } | { success: false; error: AiPhotoError };

const placeLimiter = createRateLimiter({ limit: 40, windowMs: 10 * 60_000 });
const fail = (error: AiPhotoError): PlaceResult => ({ success: false, error });

const KNOWN_ERRORS = new Set<string>(["notFound", "readOnly", "rateLimited", "tooLarge", "tooMany", "unavailable"]);

export async function placeAiPhoto(storeId: string, input: unknown): Promise<PlaceResult> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId ?? ""), "website.manage", { forWrite: true });
    if (!(EDIT_WITH_AI_AVAILABLE || DRAG_DROP_AI_AVAILABLE) || !(await isSwitchOn("editor_agent").catch(() => false))) return fail("notFound");
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) return fail("generic");
    if (!placeLimiter.check(`ai-photo:${seller.sellerId}`)) return fail("rateLimited");
    const { photo, categoryId } = parsed.data;

    // The category first, with the Categories page's own check: nothing is copied for one this person can't change.
    let taxonomy: TaxonomyContext | null = null;
    if (categoryId) {
      taxonomy = await requireTaxonomyStore(store.id, "products.edit");
      const [row] = await db
        .select({ id: sellerProductCategories.id })
        .from(sellerProductCategories)
        .where(and(eq(sellerProductCategories.id, categoryId), taxonomyInStore(sellerProductCategories, taxonomy.scope)))
        .limit(1);
      if (!row) return fail("notFound");
    }

    let placed: { src: string; alt: string };
    if (photo.kind === "stock") {
      const imported = await importStockPhoto(store.id, photo.id);
      if (!imported.success) return fail(KNOWN_ERRORS.has(imported.error) ? (imported.error as AiPhotoError) : "generic");
      placed = { src: imported.data.url, alt: imported.data.altText?.en ?? "" };
    } else {
      const verified = await verifyEditWithAiAttachments(seller.sellerId, store.id, [{ kind: "image", path: photo.path }]);
      const image = verified.ok ? verified.images[0] : undefined;
      if (!image) return fail("notFound");
      revalidateDashboardPath(`/stores/${store.id}/website/media`);
      placed = { src: image.src, alt: "" };
    }

    if (taxonomy && categoryId) {
      const updated = await db
        .update(sellerProductCategories)
        .set({ imageUrl: placed.src, updatedAt: sql`now()` })
        .where(and(eq(sellerProductCategories.id, categoryId), taxonomyInStore(sellerProductCategories, taxonomy.scope)))
        .returning({ id: sellerProductCategories.id });
      if (!updated.length) return fail("notFound");
      revalidateDashboardPath(TAXONOMY_PAGE_HREF.category, "page");
      await invalidateTaxonomy(taxonomy);
    }
    console.info("[ai-photo] placed", { storeId: store.id, source: photo.kind, category: Boolean(categoryId) });
    return { success: true, data: placed };
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" || error.code === "seller_blocked" ? "readOnly" : "notFound");
    console.error("[ai-photo] failed", { storeId: String(storeId ?? "").slice(0, 40), kind: error instanceof Error ? error.name : "error" });
    return fail("generic");
  }
}
