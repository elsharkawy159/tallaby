import "server-only";
import { db } from "@workspace/db";
import { LEADS_PAGE_SIZE, type LeadDetail, type LeadFilter, type LeadImport, type LeadPerson, type LeadRow, type LeadStatus } from "@workspace/lib/sales/leads";
import { getLead, hasGrant, listImports, listLeads, listPickable } from "@workspace/lib/sales/server";
import type { Loaded } from "../../_lib/sales-pages.server";

/** What each page of Admin › Sales team › Leads hands to the browser (ROADMAP.md F-202d). Who may not manage the sales team gets `no_access`, never an empty list. */

/** `people` still work here; only the active ones can get leads, and lead a team in `managers`. Without the admin's own record: nobody gives leads to themself (ruling L-22). */
export type Receivers = { people: (LeadPerson & { active: boolean })[]; managers: LeadPerson[] };
export type LeadsPage = Receivers & { rows: LeadRow[]; total: number; counts: Record<LeadStatus, number>; page: number; pages: number };

async function loadReceivers(actorId: string): Promise<Receivers | null> {
  const list = await listPickable(actorId);
  if (!list.ok) return null;
  return {
    people: list.people.map(({ id, name, status }) => ({ id, name, active: status === "active" })),
    managers: list.people.filter(({ role, status }) => role === "manager" && status === "active").map(({ id, name }) => ({ id, name })),
  };
}

export async function loadLeads(actorId: string, filter: LeadFilter): Promise<Loaded<LeadsPage>> {
  const receivers = await loadReceivers(actorId);
  if (!receivers) return "no_access";
  const list = await listLeads({ kind: "admin", userId: actorId }, filter);
  const pages = Math.max(1, Math.ceil(list.total / LEADS_PAGE_SIZE));
  return { ...receivers, ...list, page: Math.min(filter.page, pages), pages };
}

export type LeadPage = Receivers & { lead: LeadDetail };

export async function loadLead(actorId: string, leadId: string): Promise<Loaded<LeadPage>> {
  const receivers = await loadReceivers(actorId);
  if (!receivers) return "no_access";
  const lead = await getLead({ kind: "admin", userId: actorId }, leadId);
  return lead ? { ...receivers, lead } : "not_found";
}

export type ImportPage = Receivers & { imports: LeadImport[] };

export async function loadImport(actorId: string): Promise<Loaded<ImportPage>> {
  if (!(await hasGrant(db, actorId, "sales.manage"))) return "no_access";
  const [receivers, files] = await Promise.all([loadReceivers(actorId), listImports(actorId)]);
  if (!receivers || !files.ok) return "no_access";
  return { ...receivers, imports: files.imports };
}
