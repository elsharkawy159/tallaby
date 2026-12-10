import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

// Redirect page: answers with a real HTTP redirect (Kashier returns land here), which a streamed boundary would turn into a client-side one.
export const instant = false;

/**
 * Kashier top-ups started before the wallet moved to /wallet return here;
 * forward them (with the top-up id) to the new result page.
 */
export default async function LegacyTopUpReturnPage({
  searchParams,
}: {
  searchParams: Promise<{ topUp?: string | string[] }>;
}) {
  const { topUp } = await searchParams;
  redirect({ href: typeof topUp === "string" ? `/wallet/top-up?topUp=${encodeURIComponent(topUp)}` : "/wallet", locale: await getLocale() });
}
