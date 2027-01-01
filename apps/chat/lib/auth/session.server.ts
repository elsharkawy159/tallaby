import { cache } from "react";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { openOwnSite, type OwnSite } from "@workspace/chat-agent";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/supabase/server";
import { SESSION_ENDED } from "./page-access.lib";
import { AuthUnreachable, isOutage, saysNothing } from "./unreachable.lib";

/** Who is signed in, once per request, from the verified token. Null when the session is over; throws `AuthUnreachable` when Supabase couldn't say. */
export const sessionUserId = cache(async (): Promise<string | null> => {
  const { auth } = await createClient();
  const { data, error } = await auth.getClaims().catch((thrown: unknown) => {
    if (isOutage(thrown)) throw new AuthUnreachable();
    return { data: null, error: null };
  });
  if (saysNothing(error)) throw new AuthUnreachable();
  return (!error && data?.claims?.sub) || null;
});

/** Every signed-in page starts here. */
export async function requireUser(): Promise<string> {
  return (await sessionUserId()) ?? redirect({ href: SESSION_ENDED, locale: await getLocale() });
}

/** Every page about one website: the address is only an id, and somebody else's is an unknown page. */
export async function requireSite(siteId: string): Promise<OwnSite> {
  return (await openOwnSite(await requireUser(), siteId)) ?? notFound();
}
