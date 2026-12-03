import { describe, expect, it } from "vitest";
import { APPS } from "@workspace/apps";
import { getStoreApp } from "@workspace/lib/integrations";
import { appPrimaryAction, appState, type AppCenterStoreState } from "../../(main)/stores/[storeId]/apps/app-center.lib";
import { installLinkPath, installOffer, preselectedInstallStore, type InstallOffer } from "./install-app.lib";

const EMPTY: AppCenterStoreState = { integrations: [], installs: [], requests: [], googleSheetsEnabled: true, usdLive: true, walletUsdCents: 1000 };

/** What the pop-up offers for an app in a store with this state. */
function offer(id: string, store: Partial<AppCenterStoreState> = {}): InstallOffer {
  const manifest = APPS.find((app) => app.id === id)!;
  const state = appState(getStoreApp(id)!, { ...EMPTY, ...store });
  return installOffer(appPrimaryAction(manifest, state), { installMode: manifest.installMode, connected: state.connected });
}

describe("installLinkPath", () => {
  it("accepts every app of the registry", () => {
    for (const { slug } of APPS) expect(installLinkPath({ app: slug })).toBe(`/apps/install?app=${slug}`);
  });

  it("is null for anything else", () => {
    for (const app of [undefined, null, "", "Bosta", "size_chart", "-bosta", "a--b", "../x", "//evil.com", "a&b=c", "x".repeat(61), ["bosta"], 4]) {
      expect(installLinkPath({ app }), String(app)).toBeNull();
    }
  });
});

describe("installOffer", () => {
  it("installs a one-click app, and knows when it is there", () => {
    expect(offer("size_chart")).toBe("install");
    expect(offer("size_chart", { installs: [{ appKey: "size_chart", cancelAtPeriodEnd: false }] })).toBe("added");
    // No settings of its own.
    expect(offer("customer_notifications", { installs: [{ appKey: "customer_notifications", cancelAtPeriodEnd: false }] })).toBe("added");
  });

  it("asks for a top-up when the wallet can't pay, and never from a Pro seller for a Pro app", () => {
    expect(offer("remove_branding", { walletUsdCents: 0 })).toBe("top_up");
    expect(offer("remove_branding", { walletUsdCents: 0, isPro: true })).toBe("install");
    expect(offer("remove_branding", { usdLive: false })).toBe("unavailable");
  });

  it("connects an account once", () => {
    expect(offer("bosta")).toBe("connect");
    expect(offer("bosta", { integrations: [{ provider: "bosta", status: "connected" }] })).toBe("added");
  });

  it("opens what every store has, and never offers what isn't open", () => {
    expect(offer("coupons")).toBe("open");
    expect(offer("aramex")).toBe("unavailable");
    expect(offer("sms")).toBe("request");
    expect(offer("sms", { requests: [{ appKey: "sms", status: "requested" }] })).toBe("requested");
  });
});

describe("preselectedInstallStore", () => {
  const store = (id: string, offered: InstallOffer, writable = true) => ({ id, writable, offer: offered });

  it("chooses the only store that can be changed", () => {
    expect(preselectedInstallStore([store("a", "added")])).toBe("a");
    expect(preselectedInstallStore([store("a", "install", false), store("b", "install")])).toBe("b");
  });

  it("with several, chooses the only one without the app, else none", () => {
    expect(preselectedInstallStore([store("a", "added"), store("b", "install")])).toBe("b");
    expect(preselectedInstallStore([store("a", "install"), store("b", "install")])).toBeNull();
    expect(preselectedInstallStore([store("a", "added"), store("b", "added")])).toBeNull();
    expect(preselectedInstallStore([])).toBeNull();
  });
});
