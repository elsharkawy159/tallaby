import { createElement } from "react";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderPage } from "@/lib/testing/render-page";
import en from "@/messages/en.json";

const fake = vi.hoisted(() => ({ isSwitchOn: vi.fn(), loadPartnerLoss: vi.fn() }));

// lib/utils creates a browser Supabase client on import; nothing here calls it.
vi.mock("@/supabase/client", () => ({ createClient: () => ({}), supabase: {} }));
vi.mock("@/i18n/navigation", () => ({ usePathname: () => "/", useRouter: () => ({}) }));
vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: "deleteAccount") => createTranslator({ locale: "en", messages: en, namespace }),
}));
vi.mock("@/lib/auth/require-seller.server", () => ({ requireSeller: async () => ({ sellerId: "s1" }) }));
vi.mock("@/lib/stores/platform-switches.server", () => ({ isSwitchOn: fake.isSwitchOn }));
vi.mock("./delete-account.data", () => ({ accountDeletionAvailable: async () => true, loadPartnerLoss: fake.loadPartnerLoss }));
vi.mock("./delete-account.client", () => ({ DeleteAccountForm: () => null }));

import DeleteAccountPage from "./page";

const render = () => renderPage(createElement(DeleteAccountPage));

beforeEach(() => {
  vi.resetAllMocks();
  fake.loadPartnerLoss.mockResolvedValue({ partnerBalance: "700.00", openWithdrawal: "650.00" });
});

describe("DeleteAccountPage", () => {
  it("warns about the session's earnings without naming Tallaby Partners while joining is closed", async () => {
    fake.isSwitchOn.mockResolvedValue(false);
    const html = await render();
    expect(fake.isSwitchOn).toHaveBeenCalledWith("partners_open");
    expect(fake.loadPartnerLoss).toHaveBeenCalledWith("s1");
    expect(html).toContain("700 EGP");
    expect(html).toContain("650 EGP");
    expect(html).not.toContain("Tallaby Partners");
  });

  it("names Tallaby Partners once joining is open", async () => {
    fake.isSwitchOn.mockResolvedValue(true);
    expect(await render()).toContain("Tallaby Partners");
  });

  it.each([false, true])("says nothing when nothing can be lost (switch %s)", async (open) => {
    fake.isSwitchOn.mockResolvedValue(open);
    fake.loadPartnerLoss.mockResolvedValue(null);
    expect(await render()).not.toMatch(/you lose|Tallaby Partners/i);
  });
});
