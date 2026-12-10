import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/**
 * The store welcome page was removed (owner, 2026-11-28): the home's setup
 * steps replace it. Old links (bookmarks, emails) land on the home.
 */
export default async function StoreWelcomeRemovedPage() {
  redirect({ href: "/", locale: await getLocale() });
}
