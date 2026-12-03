import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = { marketplace: false, souq: false, consent: "granted" as "granted" | "denied" | "unset" | "pending" };

vi.mock("@/lib/marketplace/marketplace-host.client", () => ({
  useIsMarketplaceHost: () => state.marketplace,
  useIsSouqHost: () => state.souq,
}));
vi.mock("@/lib/tracking-consent.client", () => ({
  useTrackingConsent: () => state.consent,
  clearTagCookies: () => {},
}));
vi.mock("next/script", () => ({
  default: (props: { id: string; src?: string; strategy?: string; dangerouslySetInnerHTML?: { __html: string } }) => (
    <script data-id={props.id} data-strategy={props.strategy} src={props.src} dangerouslySetInnerHTML={props.dangerouslySetInnerHTML} />
  ),
}));

const { GoogleAnalytics, measurementIdFor } = await import("./google-analytics");

function render() {
  return renderToStaticMarkup(<GoogleAnalytics />);
}

describe("measurementIdFor", () => {
  it("picks the stream per host", () => {
    expect(measurementIdFor(true, false)).toBe("G-ET1FTMXB9X");
    expect(measurementIdFor(true, true)).toBe("G-YHQTX2QZYF");
    expect(measurementIdFor(false, false)).toBeNull();
  });
});

describe("GoogleAnalytics", () => {
  beforeEach(() => {
    state.marketplace = false;
    state.souq = false;
    state.consent = "granted";
  });

  it("loads tallaby.com's stream on the marketplace, lazily", () => {
    state.marketplace = true;
    const html = render();
    expect(html).toContain("id=G-ET1FTMXB9X");
    expect(html).not.toContain("G-YHQTX2QZYF");
    expect(html).not.toContain("GTM-");
    expect(html).toContain('data-strategy="lazyOnload"');
  });

  it("loads Souq's own stream on the Souq host (also a marketplace host)", () => {
    state.marketplace = true;
    state.souq = true;
    const html = render();
    expect(html).toContain("id=G-YHQTX2QZYF");
    expect(html).toContain("gtag('config', 'G-YHQTX2QZYF')");
    expect(html).toContain("GTM-TVDJ5KL2");
    expect(html).toContain("gtm.start");
    expect(html).not.toContain("G-ET1FTMXB9X");
  });

  it.each(["denied", "pending"] as const)("renders nothing while consent is %s", (consent) => {
    state.marketplace = true;
    state.souq = true;
    state.consent = consent;
    expect(render()).toBe("");
  });

  it("renders nothing on storefront hosts", () => {
    expect(render()).toBe("");
  });
});
