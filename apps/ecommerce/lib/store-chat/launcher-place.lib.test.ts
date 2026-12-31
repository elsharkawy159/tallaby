import { describe, expect, it } from "vitest";
import { WHATSAPP_BUTTON_DEFAULTS } from "@workspace/lib/stores/whatsapp-button";
import { chatShowsOn } from "./chat-pages.lib";
import { launcherPlace } from "./launcher-place.lib";

const whatsapp = WHATSAPP_BUTTON_DEFAULTS;

describe("launcherPlace", () => {
  it("clears the phone's bottom bars, opposite the WhatsApp button", () => {
    expect(launcherPlace("left", null)).toEqual({ side: "left", phone: 88, desktop: 24, popupPhone: 156, popupDesktop: 92 });
    expect(launcherPlace("left", whatsapp)).toMatchObject({ phone: 88, desktop: 24, popupPhone: 156 });
  });

  it("goes above the WhatsApp button on the same side", () => {
    expect(launcherPlace("right", whatsapp)).toMatchObject({ phone: 88 + 56 + 12, desktop: 24 + 56 + 12, popupPhone: 224, popupDesktop: 160 });
    // Low on the screen it still clears the bars.
    expect(launcherPlace("right", { ...whatsapp, offsetMobile: 0, offsetDesktop: 0 })).toMatchObject({ phone: 88, desktop: 68 });
  });

  it("ignores a WhatsApp button that isn't on this kind of screen", () => {
    expect(launcherPlace("right", { ...whatsapp, devices: "desktop" })).toMatchObject({ phone: 88, desktop: 92 });
    expect(launcherPlace("right", { ...whatsapp, devices: "mobile" })).toMatchObject({ phone: 156, desktop: 24 });
  });

  it("lifts the sales pop-up over a higher WhatsApp button on the other side", () => {
    expect(launcherPlace("left", { ...whatsapp, offsetMobile: 200, size: "large" }).popupPhone).toBe(276);
  });
});

describe("chatShowsOn", () => {
  it.each(["/cart", "/cart/checkout", "/checkout", "/orders", "/orders/1", "/profile", "/auth", "/login", "/payment/x", "/track"])("never on %s", (path) => {
    for (const pages of ["all", "products", "home"] as const) expect(chatShowsOn(pages, path)).toBe(false);
  });

  it("follows the seller's choice of pages", () => {
    const shown = (path: string) => (["all", "products", "home"] as const).filter((pages) => chatShowsOn(pages, path));
    expect(shown("/")).toEqual(["all", "home"]);
    expect(shown("/products/bag")).toEqual(["all", "products"]);
    expect(shown("/products")).toEqual(["all", "products"]);
    expect(shown("/about")).toEqual(["all"]);
  });
});
