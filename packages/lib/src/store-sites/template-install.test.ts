/**
 * What `applyStoreTemplate` fits a template to (`installStoreDetails`, plan
 * task 7): the store's language, name and forms, and for a Liquid theme the
 * shop name swap (`themeShopName`): the demo shop name its copy may carry,
 * found from the template AND the edition being installed (the pack's demo
 * shop, not the theme's own), and the settings bound to the slots that name
 * the shop, the only ones it touches. No database.
 */
import { describe, expect, it, vi } from "vitest";

const TARGETS = [{ section: "theme-footer", setting: "about" }];
const DANTELLA = { demo: { ar: "دانتيلا", en: "Dantella" }, targets: TARGETS };
const OWN = { demo: { ar: "ثيم", en: "Theme" }, targets: TARGETS };
const mocks = vi.hoisted(() => ({
  themeShopName: vi.fn((key: string, niche?: string | null) => {
    const targets = [{ section: "theme-footer", setting: "about" }];
    if (key !== "theme") return undefined;
    return niche === "dresses" ? { demo: { ar: "دانتيلا", en: "Dantella" }, targets } : { demo: { ar: "ثيم", en: "Theme" }, targets };
  }),
}));
vi.mock("@workspace/store-sections/templates", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  themeShopName: mocks.themeShopName,
}));

const { installStoreDetails } = await import("./templates.server");

describe("installStoreDetails", () => {
  it("gives a Liquid theme installed with a pack the pack's demo shop name and the theme's targets", () => {
    expect(installStoreDetails("theme", "dresses", { name: "Nada", locale: "ar", formIds: { contact: "c1" } })).toEqual({
      defaultLocale: "ar",
      storeName: "Nada",
      formIds: { contact: "c1" },
      shopName: DANTELLA,
    });
    expect(mocks.themeShopName).toHaveBeenLastCalledWith("theme", "dresses");
  });

  it("gives the theme's own demo shop name without an edition", () => {
    expect(installStoreDetails("theme", null, { name: "Nada", locale: "en", formIds: {} }).shopName).toEqual(OWN);
    expect(mocks.themeShopName).toHaveBeenLastCalledWith("theme", null);
  });

  it("gives no swap for any other template (trees and hand-written Liquid keep their copy)", () => {
    expect(installStoreDetails("tallaby-classic", "dresses", { name: "Nada", locale: "ar", formIds: {} })).toEqual({ defaultLocale: "ar", storeName: "Nada", formIds: {} });
  });
});
