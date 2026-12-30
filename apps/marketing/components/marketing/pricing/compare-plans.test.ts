import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PLANS, aiCreditsMonthlyShown } from "@workspace/lib/plans";
import { PRICE_TOKENS } from "@/lib/marketing/pricing.lib";
import { COMPARE_GROUPS, COMPARE_ROW_IDS, COMPARE_VALUE_KEYS, type CompareRow, rowDiffers } from "./compare-plans.lib";

type Json = Record<string, unknown>;

const load = (locale: string): Json =>
  JSON.parse(readFileSync(path.resolve(__dirname, `../../../messages/marketing/pricing.${locale}.json`), "utf8")) as Json;

/** Every leaf path, array indexes included, so a missing translation shows by name. */
function leaves(value: unknown, prefix = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((item, i) => leaves(item, `${prefix}.${i}`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, item]) => leaves(item, prefix ? `${prefix}.${key}` : key));
  return [prefix];
}

describe("pricing messages", () => {
  it("have the same keys in Arabic and English", () => {
    expect(leaves(load("ar")).sort()).toEqual(leaves(load("en")).sort());
  });

  it.each(["ar", "en"])("answers use only the tokens the page fills (%s)", (locale) => {
    const { faq } = load(locale).pricing as { faq: { items: { a: string }[] } };
    const filled = [...Object.keys(PRICE_TOKENS), "breakEven", "tallabyPayNote"];
    for (const { a } of faq.items) for (const [, token] of a.matchAll(/\{(\w+)\}/g)) expect(filled).toContain(token);
  });

  // F-100k: a seller must not read that every plan has everything while Free has no Tallaby Pay.
  it("says Tallaby Pay is on the plans that have it", () => {
    expect([PLANS.free.tallabyPay, PLANS.basic.tallabyPay, PLANS.pro.tallabyPay]).toEqual([false, true, true]);
    for (const locale of ["ar", "en"]) {
      const { faq } = load(locale).pricing as { faq: { tallabyPayNote: string } };
      expect(faq.tallabyPayNote).toMatch(/Plus.*Pro/);
      expect(JSON.stringify(faq).split("{tallabyPayNote}")).toHaveLength(2);
    }
  });

  // Owner, 2026-12-27: the Free plan is "Starter" on every page, never "StartUp".
  it("calls the Free plan by one name on the whole site", () => {
    const dir = path.resolve(__dirname, "../../../messages/marketing");
    const old = readdirSync(dir).filter((file) => readFileSync(path.join(dir, file), "utf8").includes("StartUp"));
    expect(old).toEqual([]);
  });
});

describe.each(["ar", "en"])("compare table messages (%s)", (locale) => {
  const compare = (load(locale).pricing as Json).compare as {
    groups: Record<string, string>;
    rows: Record<string, { label?: string; desc?: string }>;
    values: Record<string, string>;
  };

  it("names every group, row and value, and nothing more", () => {
    for (const group of COMPARE_GROUPS) expect(compare.groups[group.id], group.id).toBeTruthy();
    for (const id of COMPARE_ROW_IDS) {
      expect(compare.rows[id]?.label, id).toBeTruthy();
      expect(compare.rows[id]?.desc, id).toBeTruthy();
    }
    for (const key of COMPARE_VALUE_KEYS) expect(compare.values[key], key).toBeTruthy();
    expect(Object.keys(compare.rows).sort()).toEqual([...COMPARE_ROW_IDS].sort());
    expect(Object.keys(compare.groups).sort()).toEqual(COMPARE_GROUPS.map((group) => group.id).sort());
  });

  it("never states a plan number in the copy (numbers come from the plans module)", () => {
    const copy = JSON.stringify(compare.values);
    for (const n of [
      aiCreditsMonthlyShown("free"),
      aiCreditsMonthlyShown("basic"),
      aiCreditsMonthlyShown("pro"),
      PLANS.free.emailsMonthly,
      PLANS.basic.emailsMonthly,
      PLANS.pro.emailsMonthly,
    ]) {
      expect(copy).not.toContain(n.toLocaleString("en-US"));
    }
  });
});

const rows = COMPARE_GROUPS.flatMap((group) => group.rows);
const find = (id: string) => rows.find((row) => row.id === id)!;
const count = (cell: CompareRow["free"]) => (cell.kind === "text" ? cell.values?.count : undefined);

describe("COMPARE_GROUPS", () => {
  it("has unique row ids", () => {
    expect(new Set(COMPARE_ROW_IDS).size).toBe(COMPARE_ROW_IDS.length);
  });

  it("gives every row a cell for each of the three plans", () => {
    for (const row of rows) {
      expect(row.free, row.id).toBeDefined();
      expect(row.basic, row.id).toBeDefined();
      expect(row.pro, row.id).toBeDefined();
    }
  });

  it("only differs where the plans module differs: price, limits, AI credits, campaign emails and the features of F-204", () => {
    const differing = rows.filter(rowDiffers).map((row) => row.id).sort();
    expect(differing).toEqual(["advancedReports", "aiCredits", "developerApi", "emailCampaigns", "monthlyFee", "orderFee", "sheets", "staff", "storeLanguages", "stores"]);
  });

  it("shows Google Sheets and the two reports from Plus, and the API on Pro only", () => {
    const kinds = (id: string) => [find(id).free.kind, find(id).basic.kind, find(id).pro.kind];
    expect(kinds("sheets")).toEqual(["no", "yes", "yes"]);
    expect(kinds("advancedReports")).toEqual(["no", "yes", "yes"]);
    expect(kinds("developerApi")).toEqual(["no", "no", "yes"]);
    expect(kinds("mcp")).toEqual(["yes", "yes", "yes"]);
  });

  it("counts a row as different when only Basic differs", () => {
    const yes = { kind: "yes" } as const;
    expect(rowDiffers({ id: "x", free: yes, basic: { kind: "text", key: "none" }, pro: yes })).toBe(true);
    expect(rowDiffers({ id: "y", free: yes, basic: yes, pro: yes })).toBe(false);
  });

  it("shows monthly AI credits for the three plans: 120 / 600 / 2,000", () => {
    const row = find("aiCredits");
    expect([count(row.free), count(row.basic), count(row.pro)]).toEqual(["120", "600", "2,000"]);
  });

  it("shows 1 store on Free, 5 on Basic and 10 on Pro", () => {
    const row = find("stores");
    expect([count(row.free), count(row.basic), count(row.pro)]).toEqual(["1", "5", "10"]);
  });

  it("shows campaign emails, store languages and team members from the plans module", () => {
    const emails = find("emailCampaigns");
    expect([count(emails.free), count(emails.basic), count(emails.pro)]).toEqual(["500", "3,000", "10,000"]);
    const languages = find("storeLanguages");
    expect([count(languages.free), count(languages.basic)]).toEqual(["2", "3"]);
    expect(languages.pro).toEqual({ kind: "text", key: "unlimited" });
    const staff = find("staff");
    expect([count(staff.free), count(staff.basic), count(staff.pro)]).toEqual(["3", "5", "15"]);
  });

  it("charges an order fee on Free only, and a monthly price on Basic and Pro", () => {
    const fee = find("orderFee");
    expect([fee.free, fee.basic, fee.pro]).toEqual([{ kind: "text", key: "orderFee" }, { kind: "text", key: "none" }, { kind: "text", key: "none" }]);
    const monthly = find("monthlyFee");
    expect([monthly.free, monthly.basic, monthly.pro]).toEqual([{ kind: "text", key: "none" }, { kind: "text", key: "basicMonthly" }, { kind: "text", key: "proMonthly" }]);
  });
});
