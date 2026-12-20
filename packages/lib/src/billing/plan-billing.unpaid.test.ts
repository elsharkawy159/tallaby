import { describe, expect, it } from "vitest";
import { DuplicateStoreWalletEntryError, StoreWalletLimitError, StoreWalletNotActiveError } from "@workspace/db/wallet";
import { isUnpaidRenewalError } from "./plan-billing.server";

describe("isUnpaidRenewalError", () => {
  it("treats a frozen or closed wallet like too little balance (grace, then Free)", () => {
    expect(isUnpaidRenewalError(new StoreWalletLimitError("s"))).toBe(true);
    expect(isUnpaidRenewalError(new StoreWalletNotActiveError("s", "frozen"))).toBe(true);
    expect(isUnpaidRenewalError(new StoreWalletNotActiveError("s", "closed"))).toBe(true);
  });

  it("leaves a replay and other errors alone", () => {
    expect(isUnpaidRenewalError(new DuplicateStoreWalletEntryError("s", "debit" as never, "plan", "x"))).toBe(false);
    expect(isUnpaidRenewalError(new Error("db down"))).toBe(false);
    expect(isUnpaidRenewalError(null)).toBe(false);
  });
});
