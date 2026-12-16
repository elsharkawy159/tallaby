import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Version history actions (F-147f): the editor's listRevisions/restoreRevision.
 * The store comes from requireStore (the session seller's own store), never from
 * the client; restore writes the drafts only. The lib functions they call are
 * covered against a database in packages/lib (builder, store-sites and
 * isolation integration tests).
 */
const mocks = vi.hoisted(() => ({
  requireStore: vi.fn(),
  listStoreRevisions: vi.fn(),
  restoreRevisionToDraft: vi.fn(),
  publishStoreSite: vi.fn(),
  applyInvalidation: vi.fn(),
}));

class FakeAccessError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

vi.mock("@/lib/auth/require-seller.server", () => ({ requireStore: mocks.requireStore, resolveStaffStore: async () => null, isAccessError: (error: unknown) => error instanceof FakeAccessError }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: vi.fn() }));
vi.mock("@workspace/cache", () => ({ applyInvalidation: mocks.applyInvalidation, invalidateStoreSite: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/lib/store-sites/server", () => ({
  listStoreRevisions: mocks.listStoreRevisions,
  restoreRevisionToDraft: mocks.restoreRevisionToDraft,
  publishStoreSite: mocks.publishStoreSite,
}));
vi.mock("@workspace/lib/store-sites/preview", () => ({}));
vi.mock("@workspace/lib/store-sites/preview-product", () => ({}));
vi.mock("@workspace/lib/store-sites/ai-translate", () => ({}));
vi.mock("@workspace/store-sections/render", () => ({ storeSectionRegistry: { allowedSections: () => [] } }));
vi.mock("@workspace/lib/storefront", () => ({}));
vi.mock("@workspace/lib/storefront/server", () => ({}));
vi.mock("@workspace/lib/store-forms/server", () => ({}));
vi.mock("@workspace/lib/stores/server", () => ({}));
vi.mock("@workspace/lib/store-wallet/server", () => ({}));
vi.mock("@workspace/lib/billing/credits", () => ({}));
vi.mock("@workspace/lib/billing/server", () => ({}));
vi.mock("@workspace/ai", () => ({ aiConfigured: () => false }));
vi.mock("../editor-entry.lib", () => ({ DRAG_DROP_AI_AVAILABLE: false }));
vi.mock("./editor.data", () => ({}));

const { listRevisions, restoreRevision } = await import("./editor.server");

const SELLER = "11111111-1111-4111-8111-111111111111";
const STORE = "22222222-2222-4222-8222-222222222222";
const REVISION = "33333333-3333-4333-8333-333333333333";
const access = { seller: { sellerId: SELLER, userId: SELLER }, store: { id: STORE, subdomain: "demo", status: "active" } };

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireStore.mockResolvedValue(access);
});

describe("listRevisions", () => {
  it("lists the session seller's store, newest first as the lib returns them", async () => {
    const rows = [
      { id: "r3", revisionNumber: 3, createdAt: "2026-12-15T10:00:00Z", publishedBy: SELLER, isLive: true },
      { id: "r2", revisionNumber: 2, createdAt: "2026-12-14T10:00:00Z", publishedBy: SELLER, isLive: false },
    ];
    mocks.listStoreRevisions.mockResolvedValue(rows);
    expect(await listRevisions(STORE)).toEqual({ success: true, data: rows });
    expect(mocks.requireStore).toHaveBeenCalledWith(STORE, {});
    // The default limit (20) of the lib; ids from requireStore, not the client.
    expect(mocks.listStoreRevisions).toHaveBeenCalledWith(SELLER, STORE);
  });

  it("refuses another seller's store", async () => {
    mocks.requireStore.mockRejectedValue(new FakeAccessError("not_found"));
    expect(await listRevisions(STORE)).toEqual({ success: false, error: "notFound" });
    expect(mocks.listStoreRevisions).not.toHaveBeenCalled();
  });

  it("reports a store the lib can't find for this seller", async () => {
    mocks.listStoreRevisions.mockResolvedValue(null);
    expect(await listRevisions(STORE)).toEqual({ success: false, error: "notFound" });
  });
});

describe("restoreRevision", () => {
  it("restores into the drafts of the session seller's store, never publishing", async () => {
    mocks.restoreRevisionToDraft.mockResolvedValue({ success: true, data: { pages: 2 } });
    expect(await restoreRevision(STORE, REVISION)).toEqual({ success: true, data: { pages: 2 } });
    expect(mocks.requireStore).toHaveBeenCalledWith(STORE, { forWrite: true });
    expect(mocks.restoreRevisionToDraft).toHaveBeenCalledWith(SELLER, STORE, REVISION);
    expect(mocks.publishStoreSite).not.toHaveBeenCalled();
    // The live storefront is untouched, so its cache is too.
    expect(mocks.applyInvalidation).not.toHaveBeenCalled();
  });

  it("refuses another seller's store before touching any draft", async () => {
    mocks.requireStore.mockRejectedValue(new FakeAccessError("not_found"));
    expect(await restoreRevision(STORE, REVISION)).toEqual({ success: false, error: "notFound" });
    expect(mocks.restoreRevisionToDraft).not.toHaveBeenCalled();
  });

  it("refuses a read-only store", async () => {
    mocks.requireStore.mockRejectedValue(new FakeAccessError("store_read_only"));
    expect(await restoreRevision(STORE, REVISION)).toEqual({ success: false, error: "readOnly" });
    expect(mocks.restoreRevisionToDraft).not.toHaveBeenCalled();
  });

  it("maps a revision of another store (lib: not_found) to notFound", async () => {
    mocks.restoreRevisionToDraft.mockResolvedValue({ success: false, error: "not_found" });
    expect(await restoreRevision(STORE, REVISION)).toEqual({ success: false, error: "notFound" });
  });
});
