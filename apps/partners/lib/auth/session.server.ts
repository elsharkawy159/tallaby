import { cache } from "react";
import { io } from "next/cache";
import { getLocale } from "next-intl/server";
import { getPartner, type Partner } from "@workspace/lib/partners/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/supabase/server";
import { entryFor, joinPageRedirect, partnerPageRedirect } from "./session.lib";

/** Who is signed in, once per request, from the verified token. Any failure reads as signed out. */
export const sessionUserId = cache(async (): Promise<string | null> => {
  // The token's expiry is checked against the clock, so never while prerendering.
  await io();
  try {
    const { data, error } = await (await createClient()).auth.getClaims();
    return (!error && data?.claims.sub) || null;
  } catch {
    return null;
  }
});

/** The same, but asks Supabase: a session that was signed out elsewhere no longer counts. */
export const freshUserId = cache(async (): Promise<string | null> => {
  await io();
  try {
    return (await (await createClient()).auth.getUser()).data.user?.id ?? null;
  } catch {
    return null;
  }
});

const ownPartner = cache((id: string) => getPartner(id));

async function requireFor(userId: string | null): Promise<Partner> {
  const partner = userId ? await ownPartner(userId) : null;
  const elsewhere = partnerPageRedirect(entryFor(partner, userId !== null));
  if (elsewhere || !partner) return redirect({ href: elsewhere ?? "/join", locale: await getLocale() });
  return partner;
}

/** Every dashboard page starts here. */
export const requirePartner = async (): Promise<Partner> => requireFor(await sessionUserId());

/** For the pages that change money or the ID. */
export const requireFreshPartner = async (): Promise<Partner> => requireFor(await freshUserId());

/** For /join: someone signed in who isn't a partner yet, or whose account is closed. */
export async function requireJoining(): Promise<{ userId: string; partner: Partner | null }> {
  const userId = await sessionUserId();
  const partner = userId ? await ownPartner(userId) : null;
  const elsewhere = joinPageRedirect(entryFor(partner, userId !== null));
  if (elsewhere || !userId) return redirect({ href: elsewhere ?? "/login", locale: await getLocale() });
  return { userId, partner };
}
