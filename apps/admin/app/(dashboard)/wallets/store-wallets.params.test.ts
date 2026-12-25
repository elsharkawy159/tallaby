import { describe, expect, it } from "vitest";
import { storeTopUpListSchema, storeWalletEntryListSchema, storeWalletListSchema } from "@workspace/lib/admin";
import {
  parseStoreTopUpParams,
  parseStoreWalletEntryParams,
  parseStoreWalletListParams,
  resolveSellerWalletTab,
  resolveStoreWalletsTab,
  resolveWalletsScope,
  tabKeep,
} from "./store-wallets.params";
import { TOP_UP_PROVIDER_OPTIONS } from "./store-wallets.lib";
import { parseWalletsParams } from "./wallets.params";

describe("old /wallets links open the same view", () => {
  it("picks the scope and the tab", () => {
    expect(resolveWalletsScope(undefined)).toBe("sellers");
    expect(resolveWalletsScope("customers")).toBe("customers");
    for (const tab of ["wallets", "topups", "ledger", "credits", "audit"]) expect(resolveStoreWalletsTab(tab)).toBe(tab);
    expect(resolveStoreWalletsTab("payouts")).toBe("wallets");
    expect(resolveSellerWalletTab(undefined)).toBe("ledger");
    expect(parseWalletsParams({ scope: "customers" }).tab).toBe("payouts");
    expect(parseWalletsParams({ scope: "customers", tab: "topups", status: "pending,processing" })).toMatchObject({
      tab: "topups",
      query: { status: ["pending", "processing"] },
    });
  });

  it("reads the balance, status and ledger check filters", () => {
    expect(parseStoreWalletListParams({ balance: "negative" })).toMatchObject({
      balance: ["negative"],
      sort: { id: "balance", desc: false },
    });
    const query = parseStoreWalletListParams({ status: "frozen,closed", check: "mismatch", page: "3", pageSize: "50" });
    expect(query).toMatchObject({ status: ["frozen", "closed"], mismatchOnly: true, offset: 100, limit: 50 });
    expect(storeWalletListSchema.safeParse(query).success).toBe(true);
  });

  it("reads the ledger filters", () => {
    const query = parseStoreWalletEntryParams({ type: "fee,adjustment", direction: "debit", createdFrom: "2026-12-01" });
    expect(query).toMatchObject({ type: ["fee", "adjustment"], direction: "debit", from: "2026-12-01", to: undefined });
    expect(storeWalletEntryListSchema.safeParse(query).success).toBe(true);
  });

  it("filters top-ups by every provider the page offers, Paymob too", () => {
    for (const { value } of TOP_UP_PROVIDER_OPTIONS) {
      const query = parseStoreTopUpParams({ status: "succeeded", provider: value });
      expect(query.provider).toEqual([value]);
      expect(storeTopUpListSchema.safeParse(query).success).toBe(true);
    }
  });
});

describe("tabKeep", () => {
  it("keeps whose wallets and the page size, and drops the filters", () => {
    expect(tabKeep({ scope: "customers", pageSize: "50", status: "pending", search: "x", page: "2" })).toEqual({
      scope: "customers",
      pageSize: "50",
    });
    expect(tabKeep({ tab: "ledger" })).toEqual({ scope: null, pageSize: undefined });
  });
});
