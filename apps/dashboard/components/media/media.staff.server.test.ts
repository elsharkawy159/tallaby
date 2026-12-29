import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, asStaffWith, defaultWorld, OTHER_STORE, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * The media library for staff of a shared store (F-09d): media.add (the
 * website and products roles). Every call carries the OWNER's account and the
 * checked store (the media lib scopes by both in SQL); staff never write the
 * owner's shared library, and Storage objects they remove go through the
 * service role, only for a path of this store.
 */

let world: World = defaultWorld();
const sessionRemove = vi.fn(async () => ({ error: null }));
const serviceRemove = vi.fn(async () => ({ error: null }));
const assetRow = (storeId: string | null) => ({ id: "a1", storeId, storagePath: `${OWNER}/${storeId ?? "shared"}/0f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f.png`, altText: {} });
const mocks = vi.hoisted(() => ({
  listMediaLibrary: vi.fn(async () => ({ folders: [], assets: [] })),
  countMediaUsage: vi.fn(async () => ({})),
  recordMediaAsset: vi.fn(async () => ({ success: true, data: {} })),
  getMediaAsset: vi.fn(),
  updateMediaAsset: vi.fn(),
  deleteMediaAsset: vi.fn(async (_s: string, _st: string, _id: string, remove: (bucket: string, path: string) => Promise<void>) => {
    await remove("store-media", mocks.path);
    return { success: true, data: { storagePath: mocks.path } };
  }),
  createMediaFolder: vi.fn(async () => ({ success: true, data: {} })),
  renameMediaFolder: vi.fn(async () => ({ success: true, data: {} })),
  deleteMediaFolder: vi.fn(async () => ({ success: true, data: null })),
  folderRows: [] as { storeId: string }[],
  path: "",
}));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/lib/media/server", () => mocks);
vi.mock("@workspace/db", () => ({
  db: { select: () => ({ from: () => ({ where: () => ({ limit: async () => mocks.folderRows }) }) }) },
  and: () => null,
  eq: () => null,
  mediaFolders: {},
}));
vi.mock("@workspace/db/supabase/service", () => ({ getServiceClient: () => ({ storage: { from: () => ({ remove: serviceRemove }) } }) }));
vi.mock("@/supabase/server", () => ({ createClient: async () => ({ storage: { from: () => ({ remove: sessionRemove }) } }) }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: () => true }) }));
vi.mock("@workspace/store-editor/media/media.lib", () => ({ toAssetView: (a: unknown) => a, toFolderView: (f: unknown) => f }));

const { createFolder, createUploadPaths, deleteFolder, deleteMedia, listMedia, recordUpload, updateMedia } = await import("./media.server");

const ASSET = "12121212-1212-4212-8212-121212121212";
const FOLDER = "13131313-1313-4313-8313-131313131313";
const storePath = (storeId: string) => `${OWNER}/${storeId}/0f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f.png`;

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
  mocks.folderRows = [];
  mocks.path = storePath(STORE);
});

describe("the owner", () => {
  it("lists, uploads to shared and deletes with their own session, as before", async () => {
    expect(await listMedia(STORE)).toMatchObject({ success: true });
    expect(mocks.listMediaLibrary).toHaveBeenCalledWith(OWNER, STORE, {});
    const paths = await createUploadPaths(STORE, { shared: true, types: ["image/png"] });
    expect(paths).toMatchObject({ success: true });
    expect((paths as { data: string[] }).data[0]).toMatch(new RegExp(`^${OWNER}/shared/`));
    expect(await deleteMedia(STORE, ASSET)).toEqual({ success: true, data: null });
    expect(mocks.getMediaAsset).not.toHaveBeenCalled();
    expect(sessionRemove).toHaveBeenCalled();
    expect(serviceRemove).not.toHaveBeenCalled();
  });
});

describe.each(["website", "products"])("a %s member of THIS store (media.*)", (role) => {
  beforeEach(() => asStaff(world, role));

  it("lists and uploads into the owner's folder for this store only", async () => {
    expect(await listMedia(STORE)).toMatchObject({ success: true });
    expect(mocks.listMediaLibrary).toHaveBeenCalledWith(OWNER, STORE, {});
    const paths = await createUploadPaths(STORE, { shared: false, types: ["image/png"] });
    expect((paths as { data: string[] }).data[0]).toMatch(new RegExp(`^${OWNER}/${STORE}/`));
    expect(await recordUpload(STORE, { storagePath: storePath(STORE), filename: "a.png" })).toMatchObject({ success: true });
    expect(mocks.recordMediaAsset).toHaveBeenCalledWith(OWNER, STORE, expect.objectContaining({ storagePath: storePath(STORE) }));
  });

  it("never writes the owner's shared library or another store's path", async () => {
    expect(await createUploadPaths(STORE, { shared: true, types: ["image/png"] })).toEqual({ success: false, error: "notFound" });
    expect(await createFolder(STORE, { name: "x", shared: true })).toEqual({ success: false, error: "notFound" });
    for (const path of [`${OWNER}/shared/0f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f.png`, storePath(OWNER_STORE_2)]) {
      expect(await recordUpload(STORE, { storagePath: path, filename: "a.png" })).toEqual({ success: false, error: "invalidPath" });
    }
    mocks.getMediaAsset.mockResolvedValue(assetRow(null));
    expect(await updateMedia(STORE, ASSET, { altText: { en: "x" } })).toEqual({ success: false, error: "notFound" });
    expect(await deleteMedia(STORE, ASSET)).toEqual({ success: false, error: "notFound" });
    // A shared folder is not this store's (the query matches only this store's folders).
    expect(await deleteFolder(STORE, FOLDER)).toEqual({ success: false, error: "notFound" });
    expect(mocks.recordMediaAsset).not.toHaveBeenCalled();
    expect(mocks.createMediaFolder).not.toHaveBeenCalled();
    expect(mocks.updateMediaAsset).not.toHaveBeenCalled();
    expect(mocks.deleteMediaAsset).not.toHaveBeenCalled();
    expect(mocks.deleteMediaFolder).not.toHaveBeenCalled();
  });

  it("deletes this store's item through the service role, after checking the path", async () => {
    mocks.getMediaAsset.mockResolvedValue(assetRow(STORE));
    expect(await deleteMedia(STORE, ASSET)).toEqual({ success: true, data: null });
    expect(mocks.getMediaAsset).toHaveBeenCalledWith(OWNER, STORE, ASSET);
    expect(serviceRemove).toHaveBeenCalledWith([storePath(STORE)]);
    expect(sessionRemove).not.toHaveBeenCalled();
    mocks.folderRows = [{ storeId: STORE }];
    expect(await deleteFolder(STORE, FOLDER)).toEqual({ success: true, data: null });
    expect(mocks.deleteMediaFolder).toHaveBeenCalledWith(OWNER, STORE, FOLDER);
  });

  it("refuses to remove an object outside this store even if the lib handed one back", async () => {
    mocks.getMediaAsset.mockResolvedValue(assetRow(STORE));
    mocks.path = storePath(OWNER_STORE_2);
    expect(await deleteMedia(STORE, ASSET)).toEqual({ success: false, error: "deleteFailed" });
    expect(serviceRemove).not.toHaveBeenCalled();
  });
});

describe("the orders role, other stores, removed members", () => {
  it("never read or change the library", async () => {
    for (const [role, store, status] of [
      ["orders", STORE, "active"],
      ["website", OWNER_STORE_2, "active"],
      ["website", STORE, "removed"],
    ] as const) {
      asStaff(world, role, store, status);
      expect(await listMedia(STORE)).toEqual({ success: false, error: "notFound" });
      expect(await createUploadPaths(STORE, { shared: false, types: ["image/png"] })).toEqual({ success: false, error: "notFound" });
      expect(await listMedia(OTHER_STORE)).toEqual({ success: false, error: "notFound" });
    }
    expect(mocks.listMediaLibrary).not.toHaveBeenCalled();
  });
});

it("each switch opens only its own action (F-196)", async () => {
  mocks.getMediaAsset.mockResolvedValue(assetRow(STORE));
  mocks.updateMediaAsset.mockResolvedValue({ success: true, data: assetRow(STORE) });
  const run = async () => ({
    view: (await listMedia(STORE)).success,
    add: (await createUploadPaths(STORE, { shared: false, types: ["image/png"] })).success,
    edit: (await updateMedia(STORE, ASSET, {} as never)).success,
    delete: (await deleteMedia(STORE, ASSET)).success,
  });
  asStaffWith(world, ["media.view"]);
  expect(await run()).toEqual({ view: true, add: false, edit: false, delete: false });
  asStaffWith(world, ["media.view", "media.add"]);
  expect(await run()).toEqual({ view: true, add: true, edit: false, delete: false });
  asStaffWith(world, ["media.view", "media.edit"]);
  expect(await run()).toEqual({ view: true, add: false, edit: true, delete: false });
  asStaffWith(world, ["media.view", "media.delete"]);
  expect(await run()).toEqual({ view: true, add: false, edit: false, delete: true });
  asStaffWith(world, ["products.view"]);
  expect((await listMedia(STORE)).success).toBe(false);
});
