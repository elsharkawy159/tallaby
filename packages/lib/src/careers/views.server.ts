import { and, asc, db, eq, hrSavedViews, sql } from "@workspace/db";
import { mayHire, type Access } from "./access.lib";
import { refuse, type Result } from "./access.server";
import { isUuid } from "./careers.lib";
import { readApplicationsQuery, writeApplicationsQuery } from "./filters.lib";

/** A person's own named filters (0244). A view holds an address, never a result, so it shows only what they may see that day. */

export type SavedView = { id: string; name: string; query: string };

export const listViews = async (access: Access): Promise<SavedView[]> =>
  db.select({ id: hrSavedViews.id, name: hrSavedViews.name, query: hrSavedViews.query }).from(hrSavedViews).where(eq(hrSavedViews.userId, access.userId)).orderBy(asc(hrSavedViews.name)).limit(50);

export async function saveView(access: Access, name: unknown, query: unknown): Promise<Result> {
  const text = typeof name === "string" ? name.trim() : "";
  if (!mayHire(access) || !text || text.length > 60 || typeof query !== "string" || query.length > 4000) return refuse("invalid");
  const clean = writeApplicationsQuery({ ...readApplicationsQuery(new URLSearchParams(query)), page: 1 }).toString();
  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(hrSavedViews).where(eq(hrSavedViews.userId, access.userId));
  if (count!.n >= 50) return refuse("too_many");
  await db.insert(hrSavedViews).values({ userId: access.userId, name: text, query: clean }).onConflictDoUpdate({ target: [hrSavedViews.userId, hrSavedViews.name], set: { query: clean } });
  return { ok: true };
}

export async function deleteView(access: Access, id: string): Promise<Result> {
  if (isUuid(id)) await db.delete(hrSavedViews).where(and(eq(hrSavedViews.id, id), eq(hrSavedViews.userId, access.userId)));
  return { ok: true };
}
