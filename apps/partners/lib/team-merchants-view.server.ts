/**
 * What an employee's pages and search show of their merchants (ROADMAP.md F-202d).
 * `listSalesMerchants` decides what they reach; no id of a merchant goes on to the browser.
 * Server-only.
 */
import { SALES_MERCHANTS_PAGE_SIZE, type SalesMerchant, type SalesMerchantCounts, type SalesMerchantStage } from "@workspace/lib/sales";
import { phoneKey } from "@workspace/lib/sales/leads";
import { listSalesMerchants } from "@workspace/lib/sales/server";
import type { MerchantItem } from "@/components/team-merchants/merchants-table";
import { pageOf } from "./list-query.lib";

export type MerchantsView = { rows: MerchantItem[]; total: number; counts: SalesMerchantCounts; page: number; pages: number };

const itemOf = ({ name, deleted, stage, industry, registeredAt, source, payment, paidAt, paidWith, plan, published, products, orders, lastActivityAt, contact, leadId, owner }: SalesMerchant): MerchantItem => ({
  name, deleted, stage, industry, registeredAt, source, payment, paidAt, paidWith, plan, published, products, orders, lastActivityAt, leadId, ...(owner && { owner: owner.name }),
  contact: contact && (contact.phone || contact.email) ? { ...contact, phoneKey: phoneKey(contact.phone) } : null,
});

/** One page of somebody's own merchants, or for a manager of the team's or one person's (`whose`), or null when they have no such list now. What is searched for comes only from an action, never from an address. */
export async function merchantsView(userId: string, { page, whose, ...query }: { stage?: SalesMerchantStage; whose?: string; search?: string; page: number }): Promise<MerchantsView | null> {
  const list = await listSalesMerchants(userId, { ...(whose ? { scope: "team", memberId: whose === "team" ? undefined : whose } : { scope: "own" }), page, ...query });
  return list.ok ? { rows: list.rows.map(itemOf), total: list.total, counts: list.counts, ...pageOf(page, list.total, SALES_MERCHANTS_PAGE_SIZE) } : null;
}
