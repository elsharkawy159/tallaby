import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

// A redirect only: it has no UI to show first, so navigating here may block on it.
export const instant = false;

/**
 * `/welcome` used to open the selected store's welcome page, removed (owner,
 * 2026-11-28): the home's setup steps replace it. Old links land on the home.
 */
export default async function WelcomeRemovedPage() {
  redirect({ href: "/", locale: await getLocale() });
}
