import { beforeEach, describe, expect, it, vi } from "vitest";
import { asStaff, defaultWorld, OWNER, OWNER_STORE_2, STORE, staffWorldModule, type World } from "@/lib/auth/staff-world.fixture";

/**
 * Product photo and category image upload signing for staff (F-09d, threat
 * T13): the path is always built on the server from the store OWNER's id, and
 * only for a member of that store with products.manage. Website images
 * (logo, tab icon, banners, store media; F-09d website area): website.manage
 * or media.manage, the same way.
 */

let world: World = defaultWorld();
const signed = vi.hoisted(() => ({ paths: [] as { bucket: string; path: string }[] }));

vi.mock("@/lib/auth/require-seller.server", () => staffWorldModule(() => world));
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({
    storage: {
      from: (bucket: string) => ({
        createSignedUploadUrl: async (path: string) => {
          signed.paths.push({ bucket, path });
          return { data: { token: "t" }, error: null };
        },
      }),
    },
  }),
}));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: async () => true }));
vi.mock("@workspace/lib/stores/scope/server", () => ({
  productInStore: () => "IN",
  storeHasProduct: async () => true,
  taxonomyItemsInStore: async () => true,
}));
vi.mock("next/navigation", () => ({ notFound: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next-intl/server", () => ({ getLocale: async () => "ar" }));

const { createProductImageUploadUrl, createSellerUploadUrl, createSellersBucketUploadUrl } = await import("./seller-upload.server");

const FILE = "1734300000000-shirt.jpg";
const ownerFolder = new RegExp(`^${OWNER}/\\d{4}-\\d{2}-\\d{2}/${FILE}$`);

beforeEach(() => {
  world = defaultWorld();
  signed.paths = [];
});

describe("product photos and videos", () => {
  it("the owner: their own folder, with or without the page's store (unchanged)", async () => {
    expect(await createProductImageUploadUrl(FILE)).toMatchObject({ success: true });
    expect(await createProductImageUploadUrl(FILE, STORE)).toMatchObject({ success: true });
    expect(signed.paths.map((p) => p.path)).toEqual([expect.stringMatching(ownerFolder), expect.stringMatching(ownerFolder)]);
  });

  it("a products member of the store: the OWNER's folder, never one the client picked", async () => {
    asStaff(world, "products");
    const result = await createProductImageUploadUrl(FILE, STORE);
    expect(result).toMatchObject({ success: true, path: expect.stringMatching(ownerFolder) });
    expect(signed.paths).toEqual([{ bucket: "products", path: expect.stringMatching(ownerFolder) }]);
  });

  it("refuses a path-like file name", async () => {
    asStaff(world, "products");
    expect(await createProductImageUploadUrl(`../${OWNER}/x.jpg`, STORE)).toEqual({ success: false, error: "invalidPath" });
    expect(signed.paths).toEqual([]);
  });

  it("refuses the orders and website roles, another store, a removed member and no store at all", async () => {
    for (const [role, store, status] of [
      ["orders", STORE, "active"],
      ["website", STORE, "active"],
      ["products", OWNER_STORE_2, "active"],
      ["products", STORE, "removed"],
    ] as const) {
      asStaff(world, role, store, status);
      expect(await createProductImageUploadUrl(FILE, STORE)).toEqual({ success: false, error: "notAllowed" });
    }
    // A staff member with no seller account of their own and no store: nothing to sign.
    asStaff(world, "products");
    expect(await createProductImageUploadUrl(FILE)).toEqual({ success: false, error: "notAllowed" });
    expect(signed.paths).toEqual([]);
  });
});

describe("category and brand images (sellers bucket)", () => {
  it("a products member uploads into the OWNER's logos folder", async () => {
    asStaff(world, "products");
    expect(await createSellersBucketUploadUrl("logos", FILE, STORE)).toMatchObject({ success: true, path: `logos/${OWNER}/${FILE}` });
  });

  it("refuses a member of another store", async () => {
    asStaff(world, "products", OWNER_STORE_2);
    expect(await createSellersBucketUploadUrl("logos", FILE, STORE)).toEqual({ success: false, error: "notAllowed" });
    expect(signed.paths).toEqual([]);
  });
});

describe("website images (F-09d website area)", () => {
  it("the owner: unchanged with the page's store", async () => {
    expect(await createSellersBucketUploadUrl("logos", FILE, undefined, STORE)).toMatchObject({ success: true, path: `logos/${OWNER}/${FILE}` });
    expect(await createProductImageUploadUrl(FILE, undefined, STORE)).toMatchObject({ success: true, path: expect.stringMatching(ownerFolder) });
  });

  it("a website member: logo, tab icon, banners and banner videos in the OWNER's folder", async () => {
    asStaff(world, "website");
    expect(await createSellersBucketUploadUrl("banners", FILE, undefined, STORE)).toMatchObject({ success: true, path: `banners/${OWNER}/${FILE}` });
    expect(await createProductImageUploadUrl(FILE, undefined, STORE)).toMatchObject({ success: true, path: expect.stringMatching(ownerFolder) });
  });

  it("refuses the orders and products roles for website images, and another store", async () => {
    for (const [role, store] of [["orders", STORE], ["products", STORE], ["website", OWNER_STORE_2]] as const) {
      asStaff(world, role, store);
      expect(await createSellersBucketUploadUrl("logos", FILE, undefined, STORE)).toEqual({ success: false, error: "notAllowed" });
    }
    expect(signed.paths).toEqual([]);
  });
});

describe("store media (store-media bucket)", () => {
  const media = (storeId: string) => `${OWNER}/${storeId}/0f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f.png`;

  it("the owner: their own folder, shared included, with or without the store (unchanged)", async () => {
    expect(await createSellerUploadUrl("store-media", media(STORE))).toEqual({ success: true, token: "t" });
    expect(await createSellerUploadUrl("store-media", `${OWNER}/shared/0f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f.png`, STORE)).toEqual({ success: true, token: "t" });
  });

  it("a media.manage member: only a path of the owner's folder for THIS store", async () => {
    for (const role of ["website", "products"]) {
      asStaff(world, role);
      expect(await createSellerUploadUrl("store-media", media(STORE), STORE)).toEqual({ success: true, token: "t" });
      for (const path of [media(OWNER_STORE_2), `${OWNER}/shared/0f0f0f0f-0f0f-4f0f-8f0f-0f0f0f0f0f0f.png`]) {
        expect(await createSellerUploadUrl("store-media", path, STORE)).toEqual({ success: false, error: "invalidPath" });
      }
      // Never another bucket (top-up proofs stay the owner's).
      expect(await createSellerUploadUrl("store-top-up-proofs", `${OWNER}/x.png`, STORE)).toEqual({ success: false, error: "invalidPath" });
    }
    expect(signed.paths).toEqual([{ bucket: "store-media", path: media(STORE) }, { bucket: "store-media", path: media(STORE) }]);
  });

  it("refuses the orders role and a removed member", async () => {
    for (const [role, status] of [["orders", "active"], ["website", "removed"]] as const) {
      asStaff(world, role, STORE, status);
      expect(await createSellerUploadUrl("store-media", media(STORE), STORE)).toEqual({ success: false, error: "notAllowed" });
    }
    expect(signed.paths).toEqual([]);
  });
});
