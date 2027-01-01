import { createElement } from "react";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "@/lib/testing/render-page";
import en from "@/messages/en.json";
import type { PartnersView } from "./earn.query";

const fake = vi.hoisted(() => ({ isSwitchOn: vi.fn(), getReferralOverview: vi.fn(), loadPartnersView: vi.fn(), getPartnerTerms: vi.fn(), getRecentTermsChanges: vi.fn() }));

// lib/utils creates a browser Supabase client on import; nothing here calls it.
vi.mock("@/supabase/client", () => ({ createClient: () => ({}), supabase: {} }));
vi.mock("@/i18n/navigation", () => ({ usePathname: () => "/earn", useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async (namespace: "earn") => createTranslator({ locale: "en", messages: en, namespace }),
}));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: fake.isSwitchOn }));
vi.mock("@workspace/lib/referrals/server", () => ({ getReferralOverview: fake.getReferralOverview }));
vi.mock("@workspace/lib/partners/server", () => ({ getPartnerTerms: fake.getPartnerTerms, getRecentTermsChanges: fake.getRecentTermsChanges }));
vi.mock("./earn.query", () => ({ loadPartnersView: fake.loadPartnersView }));
vi.mock("./earn.server", () => ({ requestWithdrawal: vi.fn() }));

import { EarnSection } from "./earn.data";

const view: PartnersView = { status: "active", sellerBlocked: false, termsAccepted: true, code: "K7Q2XNP", earned: "700.00", available: "700.00", lastWithdrawal: null };
const overview = {
  code: "K7Q2XNP", earned: "700.00", paid: "0.00", available: "700.00", counts: { referred: 0, qualified: 0 },
  blockReason: null, openPayout: null, payouts: [], referrals: [],
};

const render = () => renderPage(createElement(EarnSection as never, { sellerId: "s1" }));

beforeEach(() => {
  vi.resetAllMocks();
  fake.getReferralOverview.mockResolvedValue(overview);
  fake.loadPartnersView.mockResolvedValue(view);
  fake.getPartnerTerms.mockResolvedValue({ percent: 20, months: 12 });
  fake.getRecentTermsChanges.mockResolvedValue([]);
});

describe("EarnSection", () => {
  it("is the whole program with its withdrawal while joining is closed", async () => {
    fake.isSwitchOn.mockResolvedValue(false);
    const html = await render();
    expect(fake.isSwitchOn).toHaveBeenCalledWith("partners_open");
    expect(html).toContain("Request withdrawal");
    expect(html).not.toContain("Open partner dashboard");
    expect(fake.loadPartnersView).not.toHaveBeenCalled();
  });

  it("says the seller's own percentage and time everywhere", async () => {
    fake.isSwitchOn.mockResolvedValue(false);
    expect(await render()).toContain("for one year from their signup");
    fake.getPartnerTerms.mockResolvedValue({ percent: 35, months: 24 });
    const html = await render();
    expect(html).not.toMatch(/20%|one year/);
    expect(html).toContain("You earn 35% of every payment");
    expect(html.split("24 months from their signup")).toHaveLength(3);
  });

  it("says a new change in both views: the terms, the day in Cairo and for whom", async () => {
    for (const open of [false, true]) {
      fake.isSwitchOn.mockResolvedValue(open);
      fake.getRecentTermsChanges.mockResolvedValue([]);
      expect(await render()).not.toContain("commission changed");
      fake.getRecentTermsChanges.mockResolvedValue([{ percent: 35, months: 24, who: "new", effectiveFrom: "2026-12-30 22:30:00+00" }]);
      expect(await render()).toContain("Your commission changed on Dec 31, 2026. It is now 35% for 24 months from a seller’s signup, for new sellers only.");
      fake.getRecentTermsChanges.mockResolvedValue([{ percent: 20, months: 12, who: "all", effectiveFrom: "2026-12-30 20:30:00+00" }]);
      expect(await render()).toContain("Your commission changed on Dec 30, 2026. It is now 20% for one year from a seller’s signup, for new sellers and for what your current ones pay from then on.");
      expect(fake.getRecentTermsChanges).toHaveBeenLastCalledWith("s1");
    }
  });

  it("says both when current sellers and new ones got different terms", async () => {
    fake.isSwitchOn.mockResolvedValue(false);
    fake.getRecentTermsChanges.mockResolvedValue([
      { percent: 30, months: 6, who: "current", effectiveFrom: "2026-12-20 10:00:00+00" },
      { percent: 35, months: 24, who: "new", effectiveFrom: "2026-12-30 10:00:00+00" },
    ]);
    const html = await render();
    expect(html).toContain("Your commission changed on Dec 20, 2026. It is now 30% for 6 months from a seller’s signup, for what your current sellers pay from then on.");
    expect(html).toContain("Your commission changed on Dec 30, 2026. It is now 35% for 24 months from a seller’s signup, for new sellers only.");
  });

  it("is the short card once joining is open", async () => {
    fake.isSwitchOn.mockResolvedValue(true);
    const html = await render();
    expect(html).toContain("Open partner dashboard");
    expect(html).not.toContain("Request withdrawal");
    expect(fake.getReferralOverview).not.toHaveBeenCalled();
  });

  it("tells a closed partner so while joining is closed, instead of an empty page", async () => {
    fake.isSwitchOn.mockResolvedValue(false);
    fake.getReferralOverview.mockResolvedValue(null);
    fake.loadPartnersView.mockResolvedValue({ ...view, status: "closed", code: null });
    fake.getRecentTermsChanges.mockResolvedValue([{ percent: 35, months: 24, who: "new", effectiveFrom: "2026-12-30 22:30:00+00" }]);
    const html = await render();
    expect(html).not.toContain("commission changed");
    expect(html).toContain("Earn with Tallaby");
    expect(html).toContain("Your partner account is closed");
    expect(html).not.toContain("K7Q2XNP");
  });
});
