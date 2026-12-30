import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ requireSeller: vi.fn(), isSwitchOn: vi.fn(), requestPartnerPayout: vi.fn() }));

vi.mock("@/lib/auth/require-seller.server", () => ({
  requireSeller: fake.requireSeller,
  isAccessError: (error: unknown) => (error as { code?: string } | null)?.code === "account_suspended",
}));
vi.mock("@workspace/lib/stores/switches/server", () => ({ isSwitchOn: fake.isSwitchOn }));
vi.mock("@workspace/lib/partners/server", () => ({ requestPartnerPayout: fake.requestPartnerPayout }));
vi.mock("@/lib/i18n/revalidate-dashboard-path.server", () => ({ revalidateDashboardPath: vi.fn() }));

import { requestWithdrawal } from "./earn.server";

const INPUT = { method: "bank", holderName: "Omar Ali", bankName: "CIB", accountNumber: "EG380019000500000000263180002" };
let sellers = 0;

beforeEach(() => {
  vi.resetAllMocks();
  // A new seller each time: the limiter counts per seller.
  fake.requireSeller.mockResolvedValue({ sellerId: `seller-${++sellers}` });
  fake.isSwitchOn.mockResolvedValue(false);
  fake.requestPartnerPayout.mockResolvedValue({ success: true, amount: "700.00" });
});

describe("requestWithdrawal", () => {
  it("still asks for the money of the session's seller while joining is closed", async () => {
    expect(await requestWithdrawal(INPUT)).toEqual({ success: true, amount: "700.00" });
    expect(fake.requestPartnerPayout).toHaveBeenCalledExactlyOnceWith(`seller-${sellers}`, INPUT);
  });

  it("refuses once joining is open, however often an old tab tries", async () => {
    fake.isSwitchOn.mockResolvedValue(true);
    for (let i = 0; i < 7; i++) expect(await requestWithdrawal(INPUT)).toEqual({ success: false, error: "moved" });
    expect(fake.isSwitchOn).toHaveBeenCalledWith("partners_open");
    expect(fake.requestPartnerPayout).not.toHaveBeenCalled();
  });

  it.each(["id_required", "id_pending", "id_rejected", "name_mismatch", "below_minimum"] as const)("says %s as it is", async (error) => {
    fake.requestPartnerPayout.mockResolvedValue({ success: false, error });
    expect(await requestWithdrawal(INPUT)).toEqual({ success: false, error });
  });

  it("never logs the account number", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    fake.requestPartnerPayout.mockRejectedValue(
      new Error(`Failed query: insert into "referral_payouts"\nparams: ${INPUT.accountNumber}`, { cause: Object.assign(new Error("connection lost"), { code: "08006" }) }),
    );
    expect(await requestWithdrawal(INPUT)).toEqual({ success: false, error: "generic" });
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain("connection lost");
    expect(logged).not.toContain(INPUT.accountNumber);
    expect(logged).not.toContain("params");
  });

  it("refuses a suspended seller as before", async () => {
    fake.requireSeller.mockRejectedValue({ code: "account_suspended" });
    expect(await requestWithdrawal(INPUT)).toEqual({ success: false, error: "suspended" });
  });
});
