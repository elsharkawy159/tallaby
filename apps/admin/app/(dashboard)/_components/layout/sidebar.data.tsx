import { connection } from "next/server";
import Sidebar from "./sidebar";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { getTodoCounts } from "../../todo/todo.server";

export default async function SidebarData() {
  // Request-time only: without it the prerender starts the counts and logs the aborted cookies() read on every route at build.
  await connection();
  // Both are React.cache-wrapped; the layout already loaded the user.
  const [counts, admin] = await Promise.all([getTodoCounts(), getCurrentAdminUser()]);
  const user = { name: admin.fullName?.trim() || admin.email.split("@")[0] || "Admin", email: admin.email };

  return <Sidebar counts={counts} user={user} role={admin.role} />;
}
