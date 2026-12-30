import { createElement } from "react";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "@/lib/testing/render-page";
import en from "@/messages/en.json";
import type { PartnersView } from "./earn.query";

const fake = vi.hoisted(() => ({ isSwitchOn: vi.fn(), getReferralOverview: vi.fn(), loadPartnersView: vi.fn() }));

// lib/utils creates a browser Supabase client on import; nothing here calls it.
vi.mock("@/supabase/client", () => ({ createClient: () => ({}), supabase: {} }));
vi.mock("@/i18n/navigation", () => ({ usePathname: () => "/earn", useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async (namespace: "earn") => createTranslator({ locale: "en", messages: en, namespace }),
}));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: fake.isSwitchOn }));
vi.mock("@workspace/lib/referrals/server", () => ({ getReferralOverview: fake.getReferralOverview }));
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
    const html = await render();
    expect(html).toContain("Earn with Tallaby");
    expect(html).toContain("Your partner account is closed");
    expect(html).not.toContain("K7Q2XNP");
  });
});
