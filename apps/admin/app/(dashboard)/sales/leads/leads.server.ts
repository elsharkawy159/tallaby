"use server";

import { revalidatePath } from "next/cache";
import { db } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { ExportFilter, ImportCounts, LeadExportRow, LeadFilter, LeadResult, LeadRow, LeadStatus, LeadViewer, RowResult } from "@workspace/lib/sales/leads";
import {
  assignLeads, checkImport, exportLeads, finishImport, hasGrant, importBatch, listLeads, setLeadStatus, startImport, updateLead,
  type AssignLeadsInput, type ImportBatchInput, type StartImportInput, type UpdateLeadInput,
} from "@workspace/lib/sales/server";
import { adminActorId } from "../../_lib/saas-admin.server";
import type { LeadAnswerCode } from "../_lib/leads.copy";

/**
 * Admin › Sales team › Leads actions (F-202d). Each needs `canManageUsers` here and
 * `sales.manage` in the lib, checked again inside the transaction. What is searched for comes
 * here and never in an address: servers write addresses into their logs.
 */

export type LeadAnswer<T = object> = ({ ok: true } & T) | { ok: false; error: LeadAnswerCode; fields?: string[]; whose?: "yours" | "another"; leadId?: string; assigneeIds?: string[] };

async function act<T extends object>(label: string, call: (actorId: string) => Promise<LeadResult<T>>, { refresh = false }: { refresh?: boolean } = {}): Promise<LeadAnswer<T>> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return { ok: false, error: "not_allowed" };
  try {
    // Without access a lead would only be "not found".
    if (!(await hasGrant(db, actorId, "sales.manage"))) return { ok: false, error: "not_allowed" };
    const result = await call(actorId);
    // Also when somebody else was first: the page shows something old.
    if (refresh && (result.ok || result.error === "changed")) revalidatePath("/sales/leads", "layout");
    return result;
  } catch (error) {
    logServerError("admin", `leads ${label} failed`, {}, error);
    return { ok: false, error: "failed" };
  }
}
const admin = (userId: string): LeadViewer => ({ kind: "admin", userId });

export async function searchLeadsAction(filter: LeadFilter): Promise<LeadAnswer<{ rows: LeadRow[]; total: number; counts: Record<LeadStatus, number> }>> {
  return act("search", async (actorId) => ({ ok: true, ...(await listLeads(admin(actorId), filter)) }));
}

export async function assignLeadsAction(input: AssignLeadsInput): Promise<LeadAnswer<{ moved: number; skipped: number }>> {
  return act("assign", (actorId) => assignLeads(admin(actorId), input), { refresh: true });
}

export async function saveLeadAction(input: UpdateLeadInput): Promise<LeadAnswer<{ updatedAt: string }>> {
  return act("save", (actorId) => updateLead(admin(actorId), input), { refresh: true });
}

/** `from`: the status the page showed. */
export async function setLeadStatusAction(input: { leadId: string; from: LeadStatus; status: LeadStatus }): Promise<LeadAnswer<{ updatedAt: string }>> {
  return act("status", (actorId) => setLeadStatus(admin(actorId), input), { refresh: true });
}

export async function exportLeadsAction(filter: ExportFilter): Promise<LeadAnswer<{ rows: LeadExportRow[] }>> {
  return act("export", (actorId) => exportLeads(actorId, filter));
}

export async function checkImportAction(input: Pick<ImportBatchInput, "rows" | "country">): Promise<LeadAnswer<{ results: RowResult[] }>> {
  return act("check", (actorId) => checkImport(actorId, input));
}

export async function startImportAction(input: StartImportInput): Promise<LeadAnswer<{ importId: string }>> {
  return act("start import", (actorId) => startImport(actorId, input));
}

/** Refreshes no page: 25 of them come after each other. `finishImportAction` does. */
export async function importBatchAction(input: ImportBatchInput): Promise<LeadAnswer<{ results: RowResult[]; counts: ImportCounts }>> {
  return act("import batch", (actorId) => importBatch(actorId, input));
}

export async function finishImportAction(importId: string): Promise<LeadAnswer<{ counts: ImportCounts }>> {
  return act("finish import", (actorId) => finishImport(actorId, importId), { refresh: true });
}
