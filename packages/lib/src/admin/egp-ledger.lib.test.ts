import { describe, expect, it } from "vitest";
import { LEGACY_USD_RATE_SQL, ledgerAmountEgpSql, topUpCreditEgpSql } from "./egp-ledger.lib";

describe("ledgerAmountEgpSql", () => {
  it("keeps EGP rows and converts USD rows at the EGP conversion rate, then the old USD switch rate, then 1", () => {
    const sql = ledgerAmountEgpSql("t.amount", "t.currency");
    expect(sql).toContain("t.amount * CASE WHEN t.currency = 'USD' THEN");
    expect(sql).toContain("ELSE 1 END");
    expect(LEGACY_USD_RATE_SQL.indexOf("egp_conversion_rate")).toBeLessThan(LEGACY_USD_RATE_SQL.indexOf("bs.conversion_rate"));
    expect(LEGACY_USD_RATE_SQL).toMatch(/, 1\)$/);
  });

  it("refuses anything but a plain column name", () => {
    expect(() => ledgerAmountEgpSql("t.amount; DROP TABLE x", "t.currency")).toThrow();
    expect(() => ledgerAmountEgpSql("amount", "currency)")).toThrow();
    expect(ledgerAmountEgpSql("amount", "currency")).toContain("amount *");
  });
});

describe("topUpCreditEgpSql", () => {
  it("is the EGP paid, or the old USD credit at the legacy rate", () => {
    const sql = topUpCreditEgpSql("u");
    expect(sql).toContain("u.credit_currency = 'USD' AND u.credit_amount IS NOT NULL THEN u.credit_amount *");
    expect(sql).toContain("ELSE u.amount END");
    expect(() => topUpCreditEgpSql("u; x")).toThrow();
  });
});
