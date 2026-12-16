import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OTHER_STORE, OWNER, OWNER_STORE_2, STAFF, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * The website editor for staff of a shared store (F-09d). The store-sites lib
 * is faked: what matters is who may call each action, and that every call
 * carries the OWNER's account and the checked store (the lib scopes every
 * read and write by both in SQL), with the member as the actor.
 */

let world: World = defaultWorld();
const mocks = vi.hoisted(() => ({
  saveStorePageDraft: vi.fn(async () => ({ success: true, data: { draftVersion: 2 } })),
  publishStoreSite: vi.fn(async () => ({ success: true, data: { revisionId: "r1", revisionNumber: 1 } })),
  unpublishStoreSite: vi.fn(async () => ({ success: true, data: null })),
  listStoreRevisions: vi.fn(async () => []),
  restoreRevisionToDraft: vi.fn(async () => ({ success: true, data: { pages: 1 } })),
  getStoreDraftKey: vi.fn(async () => "draft-key"),
  signStorePreviewToken: vi.fn(() => ({ token: "t", expiresAt: 1 })),
  grantWelcomeGiftSafely: vi.fn(async () => undefined),
}));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: vi.fn() }));
vi.mock("@/lib/rate-limit.lib", () => ({ createRateLimiter: () => ({ check: () => true }) }));
vi.mock("@workspace/cache", () => ({ applyInvalidation: vi.fn(), invalidateStoreSite: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/lib/store-sites/server", () => ({
  saveStorePageDraft: mocks.saveStorePageDraft,
  publishStoreSite: mocks.publishStoreSite,
  unpublishStoreSite: mocks.unpublishStoreSite,
  listStoreRevisions: mocks.listStoreRevisions,
  restoreRevisionToDraft: mocks.restoreRevisionToDraft,
  getStoreDraftKey: mocks.getStoreDraftKey,
}));
vi.mock("@workspace/lib/store-sites/preview", () => ({ storePreviewSecret: () => "secret", signStorePreviewToken: mocks.signStorePreviewToken }));
vi.mock("@workspace/lib/store-sites/preview-product", () => ({}));
vi.mock("@workspace/lib/store-sites/ai-translate", () => ({}));
vi.mock("@workspace/store-sections/render", () => ({ storeSectionRegistry: { allowedSections: () => [] } }));
vi.mock("@workspace/lib/storefront", () => ({ storeUrl: (subdomain: string) => `https://${subdomain}.example` }));
vi.mock("@workspace/lib/storefront/server", () => ({ findActiveCustomDomainForSubdomain: async () => null }));
vi.mock("@workspace/lib/store-forms/server", () => ({}));
vi.mock("@workspace/lib/stores/server", () => ({}));
vi.mock("@workspace/lib/store-wallet/server", () => ({ grantWelcomeGiftSafely: mocks.grantWelcomeGiftSafely }));
vi.mock("@workspace/lib/billing/credits", () => ({}));
vi.mock("@workspace/lib/billing/server", () => ({}));
vi.mock("@workspace/ai", () => ({ aiConfigured: () => false }));
vi.mock("../editor-entry.lib", () => ({ DRAG_DROP_AI_AVAILABLE: false }));
vi.mock("./editor.data", () => ({}));

const { listRevisions, previewLink, publish, restoreRevision, saveDraft, unpublish } = await import("./editor.server");

const PAGE = "77777777-7777-4777-8777-777777777777";
const REVISION = "88888888-8888-4888-8888-888888888888";

beforeEach(() => {
  world = defaultWorld();
  vi.clearAllMocks();
});

describe("the owner", () => {
  it("edits and publishes as before: their account, their store, themself as publisher", async () => {
    expect(await saveDraft(STORE, PAGE, { sections: [] }, 1)).toMatchObject({ success: true });
    expect(mocks.saveStorePageDraft).toHaveBeenCalledWith(OWNER, STORE, PAGE, { sections: [] }, 1, { allowedSections: [] });
    expect(await publish(STORE)).toMatchObject({ success: true });
    expect(mocks.publishStoreSite).toHaveBeenCalledWith(OWNER, STORE, OWNER, expect.objectContaining({ requireTemplateChoice: true, requireActiveProductOnFirstPublish: true, refuseWhenBillingOffline: true }));
  });
});

describe("a website member of THIS store", () => {
  beforeEach(() => asStaff(world, "website"));

  it("edits the drafts in the owner's account, scoped to this store", async () => {
    expect(await saveDraft(STORE, PAGE, { sections: [] }, 1)).toMatchObject({ success: true });
    expect(mocks.saveStorePageDraft).toHaveBeenCalledWith(OWNER, STORE, PAGE, { sections: [] }, 1, { allowedSections: [] });
    expect(await restoreRevision(STORE, REVISION)).toMatchObject({ success: true });
    expect(mocks.restoreRevisionToDraft).toHaveBeenCalledWith(OWNER, STORE, REVISION);
    expect(await listRevisions(STORE)).toMatchObject({ success: true });
  });

  it("publishes with the owner's rules (template, first product, billing) and is recorded as the publisher", async () => {
    expect(await publish(STORE)).toMatchObject({ success: true });
    expect(mocks.publishStoreSite).toHaveBeenCalledWith(OWNER, STORE, STAFF, expect.objectContaining({ requireTemplateChoice: true, requireActiveProductOnFirstPublish: true, refuseWhenBillingOffline: true }));
    expect(await unpublish(STORE)).toMatchObject({ success: true });
    expect(mocks.unpublishStoreSite).toHaveBeenCalledWith(OWNER, STORE);
  });

  it("may not publish while the owner is restricted, like the owner", async () => {
    world.restrictedOwners = [OWNER];
    expect(await publish(STORE)).toEqual({ success: false, error: "publishBlocked" });
    expect(mocks.publishStoreSite).not.toHaveBeenCalled();
    // Editing drafts stays open.
    expect(await saveDraft(STORE, PAGE, { sections: [] }, 1)).toMatchObject({ success: true });
  });

  it("gets a preview link bound to this store (not to the member)", async () => {
    const result = await previewLink(STORE);
    expect(result).toMatchObject({ success: true, data: { url: "https://store.example/api/store-preview?token=t" } });
    expect(mocks.getStoreDraftKey).toHaveBeenCalledWith(OWNER, STORE);
    expect(mocks.signStorePreviewToken).toHaveBeenCalledWith({ storeId: STORE, draftKey: "draft-key", secret: "secret" });
  });

  it("cannot reach the owner's other store or another seller's store", async () => {
    for (const store of [OWNER_STORE_2, OTHER_STORE]) {
      expect(await saveDraft(store, PAGE, { sections: [] }, 1)).toEqual({ success: false, error: "notFound" });
      expect(await publish(store)).toEqual({ success: false, error: "notFound" });
    }
    expect(mocks.saveStorePageDraft).not.toHaveBeenCalled();
    expect(mocks.publishStoreSite).not.toHaveBeenCalled();
  });
});

describe("orders and products roles, removed members", () => {
  it("never edit, publish or get a preview link", async () => {
    for (const [role, status] of [
      ["orders", "active"],
      ["products", "active"],
      ["website", "removed"],
      ["website", "left"],
    ] as const) {
      asStaff(world, role, STORE, status);
      expect(await saveDraft(STORE, PAGE, { sections: [] }, 1)).toEqual({ success: false, error: "notFound" });
      expect(await publish(STORE)).toEqual({ success: false, error: "notFound" });
      expect(await unpublish(STORE)).toEqual({ success: false, error: "notFound" });
      expect(await previewLink(STORE)).toEqual({ success: false, error: "notFound" });
    }
    expect(mocks.saveStorePageDraft).not.toHaveBeenCalled();
    expect(mocks.publishStoreSite).not.toHaveBeenCalled();
    expect(mocks.unpublishStoreSite).not.toHaveBeenCalled();
    expect(mocks.signStorePreviewToken).not.toHaveBeenCalled();
  });
});
