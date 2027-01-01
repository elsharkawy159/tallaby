/**
 * What an employee's pages and search show of leads (ROADMAP.md F-202d). The functions of
 * @workspace/lib/sales/server decide what they reach; here only what a page needs goes on to
 * the browser: no id of a merchant or an invite, and of a colleague only the id of their record
 * in the team, for the manager who gives leads out (`receiversOf`). Server-only.
 */
import { LEADS_PAGE_MAX, LEADS_PAGE_SIZE, type LeadActivity, type LeadHolder, type LeadRow, type LeadStatus, type LeadViewer } from "@workspace/lib/sales/leads";
import { getLead, leadColumns, leadCounts, leadReceivers, listLeads } from "@workspace/lib/sales/server";
import type { BoardColumn, BoardData, BoardSizes, LeadCard } from "@/components/leads/board.lib";
import type { HistoryHolder, HistoryItem, LeadItem, LeadReceiver, LeadView } from "@/components/leads/leads.lib";
import { pageOf, type leadsQuery } from "./list-query.lib";

/** Who asks, from the session: the record in the team, and the login behind it. */
export type Me = { id: string; userId: string };
const viewer = ({ userId }: Me): LeadViewer => ({ kind: "member", userId });
type Whose = ReturnType<typeof leadsQuery>["whose"];
/** Their own, the team's or one person's. The server sees to what they reach: who has no team gets their own for the team's, and nothing of somebody out of reach. */
const scope = (me: Me, whose: Whose) => (whose === "team" ? {} : { ownerId: whose ?? me.id });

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

/** A card has no phone or email: they are on the lead's page. */
function cardOf(me: Me, row: LeadRow): LeadCard {
  const { id, businessName, contactName, status, nextFollowUp, merchant, forgotten, mine, owner } = itemOf(me, row);
  return { id, businessName, contactName, status, nextFollowUp, merchant, forgotten, mine, owner };
}

export type LeadsQuery = Omit<ReturnType<typeof leadsQuery>, "view"> & { view: "due" | "all" };
type Filters = Pick<LeadsQuery, "view"> & Partial<LeadsQuery>;

/** What the list and the board both ask for. */
const filtersOf = (me: Me, { view, whose, industry, sort }: Filters) => ({ ...scope(me, whose), industry, ...(view === "due" ? ({ due: "now", sort: "follow_up" } as const) : { sort }) });

/** How many each tab has without the filters. */
async function tabsOf(me: Me, whose: Whose) {
  const { all, today, overdue } = await leadCounts(viewer(me), scope(me, whose));
  return { due: today + overdue, all };
}

/** One page of the list, and how many each tab has without the filters. */
export async function leadsView(me: Me, query: Filters & Pick<LeadsQuery, "page">) {
  const { status, page } = query;
  const [list, tabs] = await Promise.all([listLeads(viewer(me), { ...filtersOf(me, query), status, page }), tabsOf(me, query.whose)]);
  return { rows: list.rows.map((row) => itemOf(me, row)), total: list.total, counts: list.counts, tabs, ...pageOf(page, list.total, LEADS_PAGE_SIZE) };
}

/** Every column of the board: its first cards, or as many as `sizes` says. A chosen status isn't asked for, since each has its column. */
export async function boardOf(me: Me, query: Filters, sizes?: BoardSizes): Promise<BoardData> {
  const columns = await leadColumns(viewer(me), { ...filtersOf(me, query), ...(sizes && { sizes }) });
  return Object.fromEntries(Object.entries(columns).map(([status, column]) => [status, { cards: column.rows.map((row) => cardOf(me, row)), total: column.total }])) as BoardData;
}

/** The same leads on a board. */
export async function boardView(me: Me, query: Filters) {
  const [board, tabs] = await Promise.all([boardOf(me, query), tabsOf(me, query.whose)]);
  return { board, tabs };
}

/** The next cards of one column. */
export async function nextCards(me: Me, query: Filters, status: LeadStatus, seen: string[]): Promise<BoardColumn> {
  const { rows, total } = (await leadColumns(viewer(me), { ...filtersOf(me, query), status, seen }))[status] ?? { rows: [], total: 0 };
  return { cards: rows.map((row) => cardOf(me, row)), total };
}

/** One card as it is saved now, or null when it isn't theirs to see. */
export async function cardView(me: Me, leadId: string): Promise<LeadCard | null> {
  const lead = await getLead(viewer(me), leadId);
  return lead && cardOf(me, lead);
}

/** Who a manager can give leads to, or null for anybody else. The ids are of the team's records: no login, no email. */
export async function receiversOf(me: Me): Promise<LeadReceiver[] | null> {
  const people = await leadReceivers(viewer(me));
  return people && people.map(({ id, name, open, overdue, startsOn }) => ({ id, name, open, overdue, startsOn, you: id === me.id }));
}

/** The leads of a manager's team that nobody has yet and can still be given out, and who can get them. Null for anybody else. */
export async function assignView(me: Me, { status, industry, sort, page }: Partial<LeadsQuery> & Pick<LeadsQuery, "page">) {
  const people = await receiversOf(me);
  if (!people) return null;
  const { rows, total, counts } = await listLeads(viewer(me), { ownerId: "none", waiting: true, status, industry, sort, page, size: LEADS_PAGE_MAX });
  return { people, rows: rows.map((row) => itemOf(me, row)), total, counts, ...pageOf(page, total, LEADS_PAGE_MAX) };
}

/** What is searched for stays out of addresses and logs: only an action asks this. */
export async function findLeads(me: Me, { search, whose, page }: { search: string; whose?: string; page: number }) {
  const { rows, total } = await listLeads(viewer(me), { ...scope(me, whose), search, page });
  return { rows: rows.map((row) => itemOf(me, row)), total, ...pageOf(page, total, LEADS_PAGE_SIZE) };
}

/** Their own follow-ups: today's, and those that are late. */
export async function followUps(me: Me): Promise<{ today: number; overdue: number }> {
  const { today, overdue } = await leadCounts(viewer(me), scope(me, undefined));
  return { today, overdue };
}

/** The last few they got. */
export async function newestLeads(me: Me): Promise<LeadItem[]> {
  const { rows } = await listLeads(viewer(me), { ...scope(me, undefined), sort: "newest", page: 1, size: 5 });
  return rows.map((row) => itemOf(me, row));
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
