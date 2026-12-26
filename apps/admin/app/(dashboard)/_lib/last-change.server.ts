// Read-only, for Server Component pages after their own permission check; deliberately not "use server".
import { logServerError } from "@workspace/db/log";
import type { AdminAuditAction } from "@workspace/lib/admin";
import { listAdminAuditForAdmin } from "@workspace/lib/admin/server";
import type { SettingChange } from "@/components/admin-ui";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";

/** Who made the latest change of this kind, from the audit log. `undefined` when it can't be read, so the setting still shows. */
export async function lastSettingChange(action: AdminAuditAction): Promise<SettingChange | null | undefined> {
  await getCurrentAdminUser();
  try {
    const { rows } = await listAdminAuditForAdmin({ action, sellerId: null, scope: null, q: null, page: 1 });
    return rows[0] ? { at: rows[0].createdAt, by: rows[0].actorName } : null;
  } catch (error) {
    logServerError("admin", "last change read failed", { action }, error);
    return undefined;
  }
}
