import { db, sql } from "@workspace/db";

/** Whether 0207 is applied: without it the page explains how to delete by email instead. */
export async function accountDeletionAvailable(): Promise<boolean> {
  try {
    const rows = [
      ...((await db.execute(
        sql`SELECT to_regclass('public.seller_account_deletions') IS NOT NULL AND to_regclass('public.seller_account_deletion_codes') IS NOT NULL AS ok`,
      )) as Iterable<{ ok: boolean }>),
    ];
    return rows[0]?.ok === true;
  } catch {
    return false;
  }
}
