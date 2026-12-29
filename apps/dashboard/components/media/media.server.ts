"use server";

import type { StaffPermission } from "@workspace/lib/staff";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { getServiceClient } from "@workspace/db/supabase/service";
import { db, and, eq, mediaFolders } from "@workspace/db";
import { MEDIA_BUCKET, buildMediaPath, checkMediaPath, isMediaMimeType, parseMediaPath } from "@workspace/lib/media";
import {
  countMediaUsage,
  createMediaFolder,
  deleteMediaAsset,
  deleteMediaFolder,
  getMediaAsset,
  listMediaLibrary,
  recordMediaAsset,
  renameMediaFolder,
  updateMediaAsset,
} from "@workspace/lib/media/server";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { isUuid } from "@/lib/auth/access.lib";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { createClient } from "@/supabase/server";
import { toAssetView, toFolderView } from "@workspace/store-editor/media/media.lib";
import { MEDIA_ERRORS, type MediaAssetView, type MediaErrorKey, type MediaFolderView, type MediaLibraryView, type MediaResult } from "@workspace/store-editor/media/media.dto";

/**
 * Media library actions (PLAN.md P4-09), used by the library page and the
 * editor's image picker. The store id is explicit and re-checked with
 * requireStore; the seller id comes from the session only. Upload paths are
 * made here, the browser uploads to Storage under the seller's own folder
 * (bucket policy), and recordUpload checks the path, size and type before
 * the media_assets row exists.
 *
 * Staff of a shared store (F-09d) need the matching `media.*` switch (F-196). They work in the
 * OWNER's library for that one store: they see the owner's shared items but
 * never add, change or delete a shared item or folder (it is on the owner's
 * other stores too), and Storage objects they remove go through the service
 * role (the bucket policy only lets a session touch its own folder); every
 * path is checked against the owner and the store first.
 */

const uploadLimiter = createRateLimiter({ limit: 300, windowMs: 10 * 60_000 });
const MAX_BATCH = 20;

type Access = Awaited<ReturnType<typeof requireStoreOrStaff>>;

function fail<T>(error: string): MediaResult<T> {
  return { success: false, error: MEDIA_ERRORS[error] ?? (error as MediaErrorKey) ?? "generic" };
}

type MediaPermission = Extract<StaffPermission, `media.${string}`>;

async function withStore<T>(storeId: string, permission: MediaPermission, run: (access: Access) => Promise<MediaResult<T>>): Promise<MediaResult<T>> {
  try {
    const access = await requireStoreOrStaff(String(storeId), permission, { forWrite: permission !== "media.view" });
    return await run(access);
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    console.error("[media] action failed", (error as Error)?.message);
    return fail("generic");
  }
}

/** Removes a store-media object with the seller's own session (the bucket policy limits it to their folder). */
async function removeObject(bucket: string, path: string) {
  const supabase = await createClient();
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) throw new Error(`storage remove failed: ${error.message}`);
}

/**
 * The remover for this caller: the session's own (owner), or for staff the
 * service role, only for a path of the owner's folder for THIS store.
 */
function removerFor({ actor, seller, store }: Access) {
  if (actor.kind !== "staff") return removeObject;
  return async (bucket: string, path: string) => {
    if (bucket !== MEDIA_BUCKET || !isStorePath(path, seller.sellerId, store.id)) throw new Error("storage remove refused: not this store's path");
    const { error } = await getServiceClient().storage.from(bucket).remove([path]);
    if (error) throw new Error(`storage remove failed: ${error.message}`);
  };
}

/** A path in the owner's folder for this exact store (not the shared scope). */
function isStorePath(path: unknown, sellerId: string, storeId: string): boolean {
  return checkMediaPath(path, sellerId, storeId) === null && parseMediaPath(path)?.storeId === storeId.toLowerCase();
}

/** Staff may not change a shared asset (store_id NULL): it is on the owner's other stores too. */
async function staffMayChangeAsset(access: Access, assetId: string): Promise<boolean> {
  if (access.actor.kind !== "staff") return true;
  const asset = await getMediaAsset(access.seller.sellerId, access.store.id, String(assetId));
  return !!asset && asset.storeId === access.store.id;
}

/** Staff may not rename or delete a shared folder (store_id NULL). */
async function staffMayChangeFolder(access: Access, folderId: string): Promise<boolean> {
  if (access.actor.kind !== "staff") return true;
  if (!isUuid(String(folderId))) return false;
  const [row] = await db
    .select({ storeId: mediaFolders.storeId })
    .from(mediaFolders)
    .where(and(eq(mediaFolders.id, String(folderId)), eq(mediaFolders.sellerId, access.seller.sellerId), eq(mediaFolders.storeId, access.store.id)))
    .limit(1);
  return !!row;
}

const refresh = (storeId: string) => revalidateDashboardPath(`/stores/${storeId}/website/media`);

export async function listMedia(storeId: string, query: { folderId?: string | null; scope?: "all" | "store" | "shared" } = {}) {
  return withStore<MediaLibraryView>(storeId, "media.view", async ({ seller, store }) => {
    const library = await listMediaLibrary(seller.sellerId, store.id, query);
    if (!library) return fail("notFound");
    const usage = await countMediaUsage(seller.sellerId, store.id, library.assets.map((a) => a.storagePath));
    return {
      success: true,
      data: { folders: library.folders.map(toFolderView), assets: library.assets.map((a) => toAssetView(a, usage[a.storagePath] ?? 0)) },
    };
  });
}

/** Fresh object paths for a batch of uploads: '{seller}/{store|shared}/{uuid}.{ext}'. */
export async function createUploadPaths(storeId: string, input: { shared: boolean; types: string[] }) {
  return withStore<string[]>(storeId, "media.add", async ({ actor, seller, store }) => {
    const types = Array.isArray(input?.types) ? input.types : [];
    if (!types.length || types.length > MAX_BATCH || typeof input.shared !== "boolean") return fail("invalidInput");
    if (!types.every(isMediaMimeType)) return fail("invalidType");
    // Staff upload into this store only, never the owner's shared library (F-09d).
    if (input.shared && actor.kind === "staff") return fail("notFound");
    return { success: true, data: types.map((type) => buildMediaPath(seller.sellerId, input.shared ? null : store.id, type)) };
  });
}

const DISCARD_ON = new Set(["too_large", "invalid_type", "invalid_folder", "too_many", "store_read_only", "invalid_input"]);

/** Records an uploaded object; a rejected upload in the seller's own folder is removed again. */
export async function recordUpload(
  storeId: string,
  input: { storagePath: string; filename: string; width?: number | null; height?: number | null; folderId?: string | null },
) {
  return withStore<MediaAssetView>(storeId, "media.add", async (access) => {
    const { actor, seller, store } = access;
    if (!uploadLimiter.check(`media:${seller.sellerId}`)) return fail("rateLimited");
    // Staff: only an object of this store's own folder (never a shared one, F-09d).
    if (actor.kind === "staff" && !isStorePath(input?.storagePath, seller.sellerId, store.id)) return fail("invalidPath");
    const result = await recordMediaAsset(seller.sellerId, store.id, input);
    if (!result.success) {
      if (DISCARD_ON.has(result.error) && checkMediaPath(input?.storagePath, seller.sellerId, store.id) === null) {
        await removerFor(access)(MEDIA_BUCKET, input.storagePath).catch((error) => console.error("[media] discard failed", (error as Error).message));
      }
      return fail(result.error);
    }
    refresh(store.id);
    return { success: true, data: toAssetView(result.data, 0) };
  });
}

export async function updateMedia(storeId: string, assetId: string, input: { altText?: { ar?: string; en?: string }; folderId?: string | null }) {
  return withStore<MediaAssetView>(storeId, "media.edit", async (access) => {
    const { seller, store } = access;
    if (!(await staffMayChangeAsset(access, assetId))) return fail("notFound");
    const result = await updateMediaAsset(seller.sellerId, store.id, String(assetId), input);
    if (!result.success) return fail(result.error);
    const usage = await countMediaUsage(seller.sellerId, store.id, [result.data.storagePath]);
    refresh(store.id);
    return { success: true, data: toAssetView(result.data, usage[result.data.storagePath] ?? 0) };
  });
}

/** Deletes the Storage object and the row together (the row stays if Storage fails). */
export async function deleteMedia(storeId: string, assetId: string) {
  return withStore<null>(storeId, "media.delete", async (access) => {
    const { seller, store } = access;
    if (!(await staffMayChangeAsset(access, assetId))) return fail("notFound");
    try {
      const result = await deleteMediaAsset(seller.sellerId, store.id, String(assetId), removerFor(access));
      if (!result.success) return fail(result.error);
    } catch (error) {
      console.error("[media] delete failed", (error as Error)?.message);
      return fail("deleteFailed");
    }
    refresh(store.id);
    return { success: true, data: null };
  });
}

export async function createFolder(storeId: string, input: { name: string; parentId?: string | null; shared: boolean }) {
  return withStore<MediaFolderView>(storeId, "media.add", async ({ actor, seller, store }) => {
    if (input?.shared === true && actor.kind === "staff") return fail("notFound");
    const result = await createMediaFolder(seller.sellerId, store.id, input);
    if (!result.success) return fail(result.error);
    refresh(store.id);
    return { success: true, data: toFolderView(result.data) };
  });
}

export async function renameFolder(storeId: string, folderId: string, name: string) {
  return withStore<MediaFolderView>(storeId, "media.edit", async (access) => {
    const { seller, store } = access;
    if (!(await staffMayChangeFolder(access, folderId))) return fail("notFound");
    const result = await renameMediaFolder(seller.sellerId, store.id, String(folderId), String(name ?? ""));
    if (!result.success) return fail(result.error);
    refresh(store.id);
    return { success: true, data: toFolderView(result.data) };
  });
}

export async function deleteFolder(storeId: string, folderId: string) {
  return withStore<null>(storeId, "media.delete", async (access) => {
    const { seller, store } = access;
    if (!(await staffMayChangeFolder(access, folderId))) return fail("notFound");
    const result = await deleteMediaFolder(seller.sellerId, store.id, String(folderId));
    if (!result.success) return fail(result.error);
    refresh(store.id);
    return { success: true, data: null };
  });
}
