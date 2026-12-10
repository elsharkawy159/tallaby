import { connection } from "next/server";
import Sidebar from "./sidebar";
import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { getSidebarCounts } from "./sidebar.server";

export default async function SidebarData() {
  // Request-time only: without it the prerender starts getSidebarCounts, whose
  // catch then logs the aborted cookies() read on every route at build.
  await connection();
  // Both are React.cache-wrapped; the layout already loaded the user.
  const [counts, admin] = await Promise.all([getSidebarCounts(), getCurrentAdminUser()]);
  const user = { name: admin.fullName?.trim() || admin.email.split("@")[0] || "Admin", email: admin.email };

  return <Sidebar counts={counts} user={user} />;
}
