import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

// Redirect page: answers with a real HTTP redirect, which a streamed boundary would turn into a client-side one.
export const instant = false;

/** Media Buyers became a category of Freelancers (ROADMAP.md F-182). Old links keep working. */
export default async function LegacyMediaBuyersPage() {
  redirect({ href: "/freelancers?category=media_buying", locale: await getLocale() });
}
