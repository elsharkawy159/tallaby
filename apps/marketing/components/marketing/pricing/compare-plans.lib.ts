import { PLANS, type PlanId } from "@workspace/lib/plans";
import { PLAN_PRICES, formatNumber } from "@/lib/marketing/pricing.lib";

/**
 * The /pricing "Compare plans" table: every finished seller feature, grouped,
 * with what each plan gets. Only features that are live (ROADMAP.md §2.1 or
 * every task `[x]`) belong here; nothing "soon". The labels live in
 * `pricing.compare.rows.<id>` ({ label, desc }) and the values in
 * `pricing.compare.values.<key>`. Numbers come from the plans module, never
 * the copy: the plans differ by price, by limits (stores, store languages,
 * team members, AI credits, campaign emails) and by the three features of
 * ROADMAP.md F-204 (`@workspace/lib/plans`). Tallaby Pay, on Basic and Pro only, is in the page's
 * questions, not here: it is named only while its switch is on.
 */

/**
 * "yes": included (a check). "no": not in this plan (a dash). "text": a value key, with ICU values (`{count}`,
 * shown; `{n}`, the number for plural forms) or price tokens (`{pro}`).
 */
export type CompareCell = { kind: "yes" } | { kind: "no" } | { kind: "text"; key: string; values?: Record<string, string | number> };

export type CompareRow = { id: string; free: CompareCell; basic: CompareCell; pro: CompareCell };

export type CompareGroupId = "plan" | "website" | "products" | "orders" | "payments" | "shipping" | "marketing" | "ai" | "analytics" | "account";

export type CompareGroup = { id: CompareGroupId; rows: CompareRow[] };

const yes: CompareCell = { kind: "yes" };
const no: CompareCell = { kind: "no" };
const both = (id: string): CompareRow => ({ id, free: yes, basic: yes, pro: yes });
const text = (key: string, values?: Record<string, string | number>): CompareCell => ({ kind: "text", key, values });
const same = (id: string, cell: CompareCell): CompareRow => ({ id, free: cell, basic: cell, pro: cell });
/** One row whose cell comes from each plan's own numbers. */
const perPlan = (id: string, cell: (plan: PlanId) => CompareCell): CompareRow => ({ id, free: cell("free"), basic: cell("basic"), pro: cell("pro") });
/** A feature only some plans have, from the plans module. */
const feature = (id: string, key: "googleSheets" | "advancedReports" | "developerApi"): CompareRow => perPlan(id, (plan) => (PLANS[plan][key] ? yes : no));
const counted = (key: string, n: number): CompareCell => text(key, { count: formatNumber(n), n });

export const COMPARE_GROUPS: readonly CompareGroup[] = [
  {
    id: "plan",
    rows: [
      { id: "monthlyFee", free: text("none"), basic: text("basicMonthly"), pro: text("proMonthly") },
      { id: "orderFee", free: text("orderFee"), basic: text("none"), pro: text("none") },
      same("salesShare", text("none")),
      same("products", text("unlimited")),
      same("visits", text("unlimited")),
      perPlan("stores", (plan) => counted("stores", PLANS[plan].maxStores)),
      perPlan("storeLanguages", (plan) => {
        const max = PLANS[plan].maxStoreLanguages;
        return max === null ? text("unlimited") : counted("languages", max);
      }),
      perPlan("staff", (plan) => counted("staff", PLANS[plan].maxStaff)),
      both("switchPlan"),
    ],
  },
  {
    id: "website",
    rows: [
      both("templates"),
      both("builder"),
      both("theme"),
      both("pages"),
      both("forms"),
      both("media"),
      both("domain"),
      both("seo"),
      both("languages"),
      both("currency"),
      both("storeApp"),
      both("policies"),
      both("publish"),
      both("requestTheme"),
    ],
  },
  {
    id: "products",
    rows: [
      both("variants"),
      both("import"),
      both("bulkEdit"),
      both("taxonomy"),
      both("stock"),
      both("stockHistory"),
      both("lowStock"),
      both("backInStock"),
      both("minQty"),
      both("reviews"),
      both("socialProof"),
      both("trash"),
      both("feeds"),
      both("catalog"),
    ],
  },
  {
    id: "orders",
    rows: [
      both("orderStages"),
      both("bulkExport"),
      both("print"),
      both("manual"),
      both("missed"),
      both("pendingCarts"),
      both("customers"),
      both("repeatOrder"),
      both("fakeOrders"),
      both("whatsappConfirm"),
      both("checkoutForm"),
      both("simpleCheckout"),
      both("minOrder"),
      both("customerEmails"),
      both("orderAlerts"),
    ],
  },
  {
    id: "payments",
    rows: [both("cod"), both("wallets"), both("instapay"), both("cards")],
  },
  {
    id: "shipping",
    rows: [both("zones"), both("aiZones"), both("freeDelivery"), both("bosta"), both("wassalha"), both("riders")],
  },
  {
    id: "marketing",
    rows: [
      both("coupons"),
      both("discounts"),
      both("quantityOffers"),
      both("crossSell"),
      perPlan("emailCampaigns", (plan) => text("perMonthCount", { count: formatNumber(PLAN_PRICES[plan].emails) })),
      both("extraEmails"),
      both("winback"),
      both("subscribers"),
      both("audiences"),
      both("metaPixel"),
      both("googleTags"),
      feature("sheets", "googleSheets"),
    ],
  },
  {
    id: "ai",
    rows: [
      perPlan("aiCredits", (plan) => text("perMonthCount", { count: formatNumber(PLAN_PRICES[plan].aiCredits) })),
      both("extraCredits"),
      both("autofill"),
      both("aiSeo"),
      both("mcp"),
    ],
  },
  {
    id: "analytics",
    rows: [both("reports"), feature("advancedReports", "advancedReports"), both("productViews"), both("crossSellReport"), both("statements")],
  },
  {
    id: "account",
    rows: [both("arabicDashboard"), both("dashboardApp"), both("notifications"), both("signup"), both("support"), both("roadmap"), both("referral"), feature("developerApi", "developerApi")],
  },
];

/** Every row id, for the message tests. */
export const COMPARE_ROW_IDS: readonly string[] = COMPARE_GROUPS.flatMap((group) => group.rows.map((row) => row.id));

/** Every value key a cell uses, for the message tests. */
export const COMPARE_VALUE_KEYS: readonly string[] = [
  ...new Set(
    COMPARE_GROUPS.flatMap((group) => group.rows.flatMap((row) => [row.free, row.basic, row.pro])).flatMap((cell) => (cell.kind === "text" ? [cell.key] : [])),
  ),
];

/** Whether any of the three plans differs on this row (shown a little stronger). */
export function rowDiffers(row: CompareRow): boolean {
  const free = JSON.stringify(row.free);
  return JSON.stringify(row.basic) !== free || JSON.stringify(row.pro) !== free;
}
