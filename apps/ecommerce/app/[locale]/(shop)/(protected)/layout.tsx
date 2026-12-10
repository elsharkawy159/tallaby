import { storeRedirect } from "@/i18n/store-navigation.server";
import { getLocale } from "next-intl/server";
import { getAuthClaimsUser } from "@/lib/auth/current-user";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // A redirect gate only: the verified token claims are enough, and a page
  // below that authorizes anything runs its own check.
  const user = await getAuthClaimsUser();

  if (!user) {
    const locale = await getLocale();
    await storeRedirect({ href: "/login", locale });
  }

  return <>{children}</>;
}
