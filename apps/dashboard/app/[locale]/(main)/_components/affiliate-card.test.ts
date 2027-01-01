import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "@/lib/testing/render-page";

const fake = vi.hoisted(() => ({ isPartnerClosed: vi.fn(), getPartnerTerms: vi.fn() }));

// lib/utils creates a browser Supabase client on import; nothing here calls it.
vi.mock("@/supabase/client", () => ({ createClient: () => ({}), supabase: {} }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => createElement("a", { href }, children) }));
vi.mock("@workspace/lib/partners/server", () => ({ getPartnerTerms: fake.getPartnerTerms }));
vi.mock("../earn/earn.query", () => ({ isPartnerClosed: fake.isPartnerClosed }));

import { AffiliateCard, AffiliateCardSkeleton } from "./affiliate-card";

const render = (sellerId: string) => renderPage(createElement(AffiliateCard as never, { sellerId }));

beforeEach(() => {
  vi.resetAllMocks();
  fake.getPartnerTerms.mockResolvedValue({ percent: 20, months: 12 });
});

describe("AffiliateCard", () => {
  it("offers the link to the session's seller", async () => {
    fake.isPartnerClosed.mockResolvedValue(false);
    expect(await render("s1")).toContain("Get your link");
    expect(fake.isPartnerClosed).toHaveBeenCalledWith("s1");
  });

  it("says the seller's own percentage and time", async () => {
    fake.isPartnerClosed.mockResolvedValue(false);
    expect(await render("s1")).toContain("Earn 20% of everything each seller you invite pays, for a year.");
    fake.getPartnerTerms.mockResolvedValue({ percent: 35, months: 24 });
    const html = await render("s1");
    expect(html).toContain("Earn 35% of everything each seller you invite pays, for 24 months.");
    expect(html).not.toContain("20%");
    expect(fake.getPartnerTerms).toHaveBeenCalledWith("s1");
  });

  it("shows nothing to a closed partner", async () => {
    fake.isPartnerClosed.mockResolvedValue(true);
    expect(await render("s1")).not.toContain("Get your link");
  });

  it("holds the card's exact place while loading, out of reach", async () => {
    const html = await renderPage(createElement(AffiliateCardSkeleton));
    expect(html).toContain("Get your link");
    expect(html).toMatch(/^<div[^>]*inert/);
    expect(html).toContain("invisible");
  });
});
