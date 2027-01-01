/**
 * What an employee's pages and search show of leads (ROADMAP.md F-202d). The functions of
 * @workspace/lib/sales/server decide what they reach; here only what a page needs goes on to
 * the browser: no id of a colleague, a merchant or an invite. Server-only.
 */
import { LEADS_PAGE_SIZE, type LeadActivity, type LeadHolder, type LeadRow, type LeadStatus, type LeadViewer } from "@workspace/lib/sales/leads";
import { getLead, listLeads } from "@workspace/lib/sales/server";
import type { HistoryHolder, HistoryItem, LeadItem, LeadView } from "@/components/leads/leads.lib";
import { pageOf, type leadsQuery } from "./list-query.lib";

/** Who asks, from the session: the record in the team, and the login behind it. */
export type Me = { id: string; userId: string };
const viewer = ({ userId }: Me): LeadViewer => ({ kind: "member", userId });
/** Without `team` only their own. Asked for by somebody who has no team, it is their own too: the server sees to it. */
const scope = (me: Me, team: boolean) => (team ? {} : { ownerId: me.id });

const itemOf = (me: Me, row: LeadRow): LeadItem => ({
  id: row.id,
  businessName: row.businessName,
  contactName: row.contactName,
  email: row.email,
  phone: row.phone,
  phoneKey: row.phoneKey,
  industry: row.industry,
  city: row.city,
  status: row.status,
  nextFollowUp: row.nextFollowUp,
  merchant: row.merchant && (row.merchant === "another" ? "another" : { name: row.merchant.name }),
  forgotten: row.forgotten,
  mine: row.owner?.id === me.id,
  owner: row.owner && row.owner.id !== me.id ? row.owner.name : null,
});

export type LeadsQuery = Omit<ReturnType<typeof leadsQuery>, "view"> & { view: "due" | "all" };

/** One page of the list, and how many each tab has without the filters. */
export async function leadsView(me: Me, { view, whose, status, industry, sort, page }: Pick<LeadsQuery, "view" | "page"> & Partial<LeadsQuery>) {
  const mine = scope(me, whose === "team");
  const [list, due, all] = await Promise.all([
    listLeads(viewer(me), { ...mine, status, industry, page, ...(view === "due" ? { due: "now", sort: "follow_up" } : { sort }) }),
    listLeads(viewer(me), { ...mine, due: "now", page: 1 }),
    listLeads(viewer(me), { ...mine, page: 1 }),
  ]);
  return { rows: list.rows.map((row) => itemOf(me, row)), total: list.total, counts: list.counts, tabs: { due: due.total, all: all.total }, ...pageOf(page, list.total, LEADS_PAGE_SIZE) };
}

/** What is searched for stays out of addresses and logs: only an action asks this. */
export async function findLeads(me: Me, { search, team, page }: { search: string; team?: boolean; page: number }) {
  const { rows, total } = await listLeads(viewer(me), { ...scope(me, team === true), search, page });
  return { rows: rows.map((row) => itemOf(me, row)), total, ...pageOf(page, total, LEADS_PAGE_SIZE) };
}

/** Their own follow-ups: today's, and those that are late. */
export async function followUps(me: Me): Promise<{ today: number; overdue: number }> {
  const [today, overdue] = await Promise.all((["today", "overdue"] as const).map((due) => listLeads(viewer(me), { ...scope(me, false), due, page: 1 })));
  return { today: today!.total, overdue: overdue!.total };
}

/** One lead with its history, or null when it isn't theirs to see. */
export async function leadView(me: Me, leadId: string): Promise<LeadView | null> {
  const lead = await getLead(viewer(me), leadId);
  if (!lead) return null;
  const { score, website, socialLinks, source, note, phoneOfMerchant, inviteState, lastContactedAt, createdAt, updatedAt, history } = lead;
  return { ...itemOf(me, lead), score, website, socialLinks, source, note, phoneOfMerchant, inviteState, lastContactedAt, createdAt, updatedAt, history: history.map((row) => historyOf(me, row)) };
}

function historyOf(me: Me, { id, kind, text, by, from, to, fields, createdAt }: LeadActivity): HistoryItem {
  const holder = (who: LeadActivity["from"]): HistoryHolder | null => {
    const person = who as LeadHolder | null;
    return person && { name: person.name, team: person.team, you: person.id === me.id };
  };
  return {
    id,
    kind,
    text,
    by: by === null ? { who: "system", name: null } : by.kind === "admin" ? { who: "admin", name: null } : { who: by.id === me.id ? "you" : "person", name: by.name },
    statuses: kind === "status" || kind === "system" ? { from: from as LeadStatus | null, to: to as LeadStatus | null } : null,
    holders: kind === "assignment" ? { from: holder(from), to: holder(to) } : null,
    fields: fields ?? [],
    createdAt,
  };
}
