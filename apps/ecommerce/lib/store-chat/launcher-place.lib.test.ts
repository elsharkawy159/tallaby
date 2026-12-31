import { describe, expect, it } from "vitest";
import { WHATSAPP_BUTTON_DEFAULTS } from "@workspace/lib/stores/whatsapp-button";
import { chatShowsOn } from "./chat-pages.lib";
import { launcherCss, launcherPlace } from "./launcher-place.lib";

const whatsapp = WHATSAPP_BUTTON_DEFAULTS;

describe("launcherPlace", () => {
  it("clears the phone's bottom bars, opposite the WhatsApp button", () => {
    expect(launcherPlace("left", null)).toEqual({ side: "left", phone: 88, desktop: 24, overWhatsApp: 0 });
    expect(launcherPlace("left", whatsapp)).toMatchObject({ phone: 88, desktop: 24 });
  });

  it("goes above the WhatsApp button on the same side", () => {
    expect(launcherPlace("right", whatsapp)).toMatchObject({ phone: 88 + 56 + 12, desktop: 24 + 56 + 12 });
    // Low on the screen it still clears the bars.
    expect(launcherPlace("right", { ...whatsapp, offsetMobile: 0, offsetDesktop: 0 })).toMatchObject({ phone: 88, desktop: 68 });
  });

  it("ignores a WhatsApp button that isn't on this kind of screen", () => {
    expect(launcherPlace("right", { ...whatsapp, devices: "desktop" })).toMatchObject({ phone: 88, desktop: 92 });
    expect(launcherPlace("right", { ...whatsapp, devices: "mobile" })).toMatchObject({ phone: 156, desktop: 24 });
  });
});

describe("launcherCss", () => {
  it("rises above a docked buy bar, and lifts the sales pop-up over both buttons", () => {
    const css = launcherCss(launcherPlace("left", { ...whatsapp, offsetMobile: 200, size: "large" }));
    expect(css).toContain("body:has(.sf-chat){--sf-chat-bottom:88px}body:has(.sf-chat):has([data-docked-buy]){--sf-chat-bottom:199px}");
    expect(css).toContain("body:has(.sf-chat):has([data-sf-buy-bar=always]){--sf-chat-bottom:88px}");
    expect(css).toContain("[data-sales-popup]{bottom:max(calc(var(--sf-chat-bottom) + 68px + env(safe-area-inset-bottom)),calc(276px + env(safe-area-inset-bottom)))}");
    // Already higher than the bar: it stays.
    expect(launcherCss({ side: "left", phone: 300, desktop: 200, overWhatsApp: 0 })).not.toMatch(/199px|:88px/);
    expect(css.split("{")).toHaveLength(css.split("}").length);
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
