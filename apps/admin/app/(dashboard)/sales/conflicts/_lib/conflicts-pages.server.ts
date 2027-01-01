import "server-only";
import type { CaseKind } from "@workspace/lib/sales";
import { listCases, listReceivers, type CaseRow, type PickablePerson } from "@workspace/lib/sales/server";
import { read, type Loaded } from "../../_lib/sales-pages.server";

/** `people`: who can get the merchant of somebody who left, without the admin themself and the teams they manage. Empty when no such case is shown. */
export type ConflictsPage = { rows: CaseRow[]; counts: Record<CaseKind, number>; page: number; pages: number; people: Pick<PickablePerson, "id" | "name">[] };

export async function loadConflicts(actorId: string, filter: { kind?: CaseKind; page: number }): Promise<Loaded<ConflictsPage>> {
  const list = read(await listCases(actorId, filter));
  if (typeof list === "string") return list;
  const { rows, counts, page, pages } = list;
  if (!rows.some(({ kind }) => kind === "left")) return { rows, counts, page, pages, people: [] };
  const picked = read(await listReceivers(actorId));
  if (typeof picked === "string") return picked;
  return { rows, counts, page, pages, people: picked.people.map(({ id, name }) => ({ id, name })) };
}
