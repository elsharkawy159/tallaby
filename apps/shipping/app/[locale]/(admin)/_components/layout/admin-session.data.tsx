import { redirect } from "next/navigation";

import { getShippingUser } from "@/lib/auth";

import { UserMenu } from "./user-menu";

/**
 * The admin role check (moved unchanged from the layout so the layout awaits
 * nothing) and the signed-in admin's menu. The proxy already gates this, but a
 * direct request skips the proxy's navigation rules, so it re-checks here.
 * `getShippingUser` is React.cache-wrapped: one auth round trip per request.
 */
export async function AdminSession() {
  const user = await getShippingUser();

  if (!user) redirect("/login");
  if (user.role === "driver") redirect("/");
  if (user.role !== "admin" || !user.isVerified || user.isSuspended) {
    redirect("/login?error=forbidden");
  }

  return <UserMenu name={user.fullName ?? "Admin"} email={user.email ?? ""} />;
}
