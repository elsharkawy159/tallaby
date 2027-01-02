import { unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { logServerError } from "@workspace/db/log";
import Sidebar from "./sidebar";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { getCachedAdminToday } from "./sidebar-today.data";
import { getTodoCounts } from "../../todo/todo.server";

/** The menu works without them. */
const readToday = () =>
  getCachedAdminToday().catch((error: unknown) => {
    unstable_rethrow(error);
    logServerError("admin", "today counts failed", {}, error);
    return null;
  });

export default async function SidebarData() {
  // Request-time only: without it the prerender starts the counts and logs the aborted cookies() read on every route at build.
  await connection();
  // Both are React.cache-wrapped; the layout already loaded the user.
  const [counts, admin, today] = await Promise.all([getTodoCounts(), getCurrentAdminUser(), readToday()]);
  const user = { name: admin.fullName?.trim() || admin.email.split("@")[0] || "Admin", email: admin.email };

  return <Sidebar counts={counts} today={today} user={user} role={admin.role} />;
}
