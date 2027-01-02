import { getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { getVapidPublicKey } from "@/lib/push/admin-push.server";
import Header from "./header";

/**
 * The header with the signed-in admin, streamed into the layout's <Suspense>
 * hole so the layout itself awaits nothing (static shell). `getCurrentAdminUser`
 * is React.cache-wrapped, so this shares one auth round trip with the sidebar
 * and the page; it throws for a non-admin, so no admin data ever renders.
 */
export default async function HeaderData() {
  const user = await getCurrentAdminUser();
  return <Header user={user} pushPublicKey={getVapidPublicKey()} />;
}
