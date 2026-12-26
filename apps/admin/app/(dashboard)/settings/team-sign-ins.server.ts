// Deliberately NOT "use server": read by the Settings page only.

import { db, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import type { LastSignIn } from "../sellers/[id]/seller-facts.lib";

/**
 * Each admin's last sign-in, by user id, straight from Supabase Auth: nothing
 * writes `users.last_login_at`. An empty map when the read fails, so the team
 * still shows; someone missing from it is "Unknown", never "Never".
 */
export async function getTeamSignIns(): Promise<Map<string, LastSignIn>> {
  await getCurrentAdminUser();
  try {
    const rows = await db.execute<{ id: string; at: string | Date | null }>(sql`
      SELECT u.id, a.last_sign_in_at AS at
      FROM users u JOIN auth.users a ON a.id = u.id
      WHERE u.role = 'admin'
    `);
    return new Map(
      [...rows].map((row) => [row.id, row.at ? { state: "known", at: new Date(row.at).toISOString() } : { state: "never" }]),
    );
  } catch (error) {
    logServerError("admin", "team sign-ins read failed", {}, error);
    return new Map();
  }
}
