import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = { marketplace: true, consent: "granted" as "granted" | "denied" | "pending" };

vi.mock("@/lib/marketplace/marketplace-host.client", () => ({ useIsMarketplaceHost: () => state.marketplace }));
vi.mock("@/lib/tracking-consent.client", () => ({ useTrackingConsent: () => state.consent, clearTagCookies: () => {} }));
vi.mock("next/script", () => ({
  default: (props: { id: string; src?: string; dangerouslySetInnerHTML?: { __html: string } }) => (
    <script data-id={props.id} src={props.src} dangerouslySetInnerHTML={props.dangerouslySetInnerHTML} />
  ),
}));

const { GoogleAnalytics } = await import("./google-analytics");
const { docsOrigin, themesOrigin } = await import("@workspace/lib/storefront/platform-hosts");

function render(host: string) {
  vi.stubGlobal("window", { location: { host } });
  return renderToStaticMarkup(<GoogleAnalytics />);
}

describe("GoogleAnalytics", () => {
  beforeEach(() => {
    state.marketplace = true;
    state.consent = "granted";
  });
  afterEach(() => vi.unstubAllGlobals());

  it("loads each site's own tag only", () => {
    const docs = render(new URL(docsOrigin()).host);
    const themes = render(new URL(themesOrigin()).host);
    const site = render("tallaby.com");
    expect(docs).toContain("GTM-W3KC8LRM");
    expect(docs).toContain("gtm.start");
    expect(docs).not.toContain("G-ET1FTMXB9X");
    expect(themes).toContain("GTM-TF6V4BFT");
    expect(themes).not.toContain("GTM-W3KC8LRM");
    expect(site).toContain("G-ET1FTMXB9X");
    expect(site).not.toContain("GTM-");
  });

  it("loads nothing after a decline, before the choice is known, or on a store", () => {
    const host = new URL(docsOrigin()).host;
    state.consent = "denied";
    expect(render(host)).toBe("");
    state.consent = "pending";
    expect(render(host)).toBe("");
    state.consent = "granted";
    state.marketplace = false;
    expect(render(host)).toBe("");
  });
});
