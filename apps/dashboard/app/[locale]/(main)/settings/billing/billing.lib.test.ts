import { describe, expect, it } from "vitest";
import { billingDetailsSchema, parseBillingDetails } from "./billing.dto";
import { billingTabHref, invoiceNumber, parseBillingTab, planChargePeriod } from "./billing.lib";

describe("billing tabs", () => {
  it("opens the overview for anything it doesn't know", () => {
    expect(parseBillingTab("invoices")).toBe("invoices");
    expect(parseBillingTab("nope")).toBe("overview");
    expect(parseBillingTab(["invoices"])).toBe("overview");
    expect(parseBillingTab(undefined)).toBe("overview");
    expect(billingTabHref("overview")).toBe("/settings/billing");
  });
});

describe("invoiceNumber", () => {
  it("uses the Cairo day and the start of the entry id", () => {
    // 23:30 UTC is already the next day in Cairo.
    expect(invoiceNumber({ id: "ab12cd34-0000-4000-8000-000000000000", createdAt: "2026-12-29 23:30:00+00" })).toBe("TLB-20261230-AB12CD34");
  });
});

describe("planChargePeriod", () => {
  it("ends after the months that were paid", () => {
    const period = planChargePeriod({ plan: "pro", interval: "quarterly", periodStart: "2027-01-10T10:00:00.000Z" });
    expect(period?.end.toISOString()).toBe("2027-04-10T10:00:00.000Z");
  });
  it("is null for a charge with no period", () => {
    for (const metadata of [null, {}, { interval: "weekly", periodStart: "2027-01-10" }, { interval: "monthly", periodStart: "x" }]) {
      expect(planChargePeriod(metadata)).toBeNull();
    }
  });
});

describe("billing details", () => {
  it("trims, and reads a missing or broken column as empty", () => {
    expect(billingDetailsSchema.parse({ companyName: " شركة النور ", taxNumber: "123-456-789" })).toEqual({
      companyName: "شركة النور",
      address: "",
      taxNumber: "123-456-789",
    });
    expect(parseBillingDetails(null)).toEqual({ companyName: "", address: "", taxNumber: "" });
    expect(parseBillingDetails({ companyName: 5 })).toEqual({ companyName: "", address: "", taxNumber: "" });
  });
  it("refuses markup and long texts", () => {
    expect(billingDetailsSchema.safeParse({ taxNumber: "<b>1</b>" }).success).toBe(false);
    expect(billingDetailsSchema.safeParse({ address: "x".repeat(301) }).success).toBe(false);
  });
});
