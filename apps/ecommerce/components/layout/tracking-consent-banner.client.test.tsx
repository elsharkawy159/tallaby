import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import ar from "../../messages/ar.json";

const state = { marketplace: true, souq: true, locale: "en" };

vi.mock("next-intl", async (importActual) => {
  const actual = await importActual<typeof import("next-intl")>();
  return {
    ...actual,
    useLocale: () => state.locale,
    useTranslations: (namespace: string) =>
      actual.createTranslator({ locale: state.locale, messages: state.locale === "ar" ? ar : en, namespace } as never),
  };
});
vi.mock("@/i18n/navigation", () => ({ Link: (p: { href: string; children: unknown }) => <a href={p.href}>{p.children as never}</a> }));
vi.mock("@/lib/marketplace/marketplace-host.client", () => ({
  useIsMarketplaceHost: () => state.marketplace,
  useIsSouqHost: () => state.souq,
}));
vi.mock("@/lib/tracking-consent.client", () => ({
  useTrackingConsent: () => "granted",
  onOpenCookieSettings: () => () => {},
  openCookieSettings: () => {},
  writeTrackingConsent: () => {},
}));
// The banner is only on screen after "Cookie settings"; render its open state directly.
vi.mock("@/lib/tracking-consent.lib", () => ({ shouldShowConsentBanner: () => true }));

const { TrackingConsentBanner } = await import("./tracking-consent-banner.client");

describe("TrackingConsentBanner on Souq", () => {
  beforeEach(() => {
    state.marketplace = true;
    state.souq = true;
    state.locale = "en";
  });

  it("uses the Souq wording (no Meta Pixel) and sits above the bottom nav / buy bar", () => {
    const html = renderToStaticMarkup(<TrackingConsentBanner />);
    expect(html).toContain(en.trackingConsent.textSouq);
    expect(html).not.toContain("Meta Pixel");
    expect(html).toContain("3.5rem");
    expect(html).toContain("souq-buy-bar");
  });

  it("links to the policy on tallaby.com in both locales", () => {
    expect(renderToStaticMarkup(<TrackingConsentBanner />)).toMatch(/href="[^"]*\/privacy#cookies"/);
    state.locale = "ar";
    const html = renderToStaticMarkup(<TrackingConsentBanner />);
    expect(html).toContain(ar.trackingConsent.textSouq);
    expect(html).not.toContain("/en/privacy");
  });

  it("renders nothing on storefront hosts", () => {
    state.marketplace = false;
    state.souq = false;
    expect(renderToStaticMarkup(<TrackingConsentBanner />)).toBe("");
  });
});
