/**
 * What `applyStoreTemplate` fits a template to (`installStoreDetails`, plan
 * task 7): the store's language, name and forms, and for a Liquid theme the
 * demo shop name its copy may carry, found from the template AND the edition
 * being installed (the pack's demo shop, not the theme's own). No database.
 */
import { describe, expect, it, vi } from "vitest";

const DANTELLA = { ar: "دانتيلا", en: "Dantella" };
const OWN = { ar: "ثيم", en: "Theme" };
const mocks = vi.hoisted(() => ({
  themeDemoStoreName: vi.fn((key: string, niche?: string | null) => (key === "theme" ? (niche === "dresses" ? { ar: "دانتيلا", en: "Dantella" } : { ar: "ثيم", en: "Theme" }) : undefined)),
}));
vi.mock("@workspace/store-sections/templates", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  themeDemoStoreName: mocks.themeDemoStoreName,
}));

const { installStoreDetails } = await import("./templates.server");

describe("installStoreDetails", () => {
  it("gives a Liquid theme installed with a pack the pack's demo shop name", () => {
    expect(installStoreDetails("theme", "dresses", { name: "Nada", locale: "ar", formIds: { contact: "c1" } })).toEqual({
      defaultLocale: "ar",
      storeName: "Nada",
      formIds: { contact: "c1" },
      demoStoreName: DANTELLA,
    });
    expect(mocks.themeDemoStoreName).toHaveBeenLastCalledWith("theme", "dresses");
  });

  it("gives the theme's own demo shop name without an edition", () => {
    expect(installStoreDetails("theme", null, { name: "Nada", locale: "en", formIds: {} }).demoStoreName).toEqual(OWN);
    expect(mocks.themeDemoStoreName).toHaveBeenLastCalledWith("theme", null);
  });

  it("gives no demo shop name for any other template (trees and hand-written Liquid keep their copy)", () => {
    expect(installStoreDetails("tallaby-classic", "dresses", { name: "Nada", locale: "ar", formIds: {} })).toEqual({ defaultLocale: "ar", storeName: "Nada", formIds: {} });
  });
});
