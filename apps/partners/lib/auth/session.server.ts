import { cache } from "react";
import { io } from "next/cache";
import { getLocale } from "next-intl/server";
import { getPartner, type Partner } from "@workspace/lib/partners/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/supabase/server";
import { entryFor, joinPageRedirect, partnerPageRedirect } from "./session.lib";
import { AuthUnreachable, isOutage, saysNothing } from "./unreachable.lib";

type Auth = Awaited<ReturnType<typeof createClient>>["auth"];
type Answer = { userId: string | null | undefined; error: { status?: number } | null };

/** Null when the session is over; throws `AuthUnreachable` when Supabase couldn't say. */
async function ask(question: (auth: Auth) => Promise<Answer>): Promise<string | null> {
  // The token's expiry is checked against the clock, so never while prerendering.
  await io();
  const { auth } = await createClient();
  const { userId, error } = await question(auth).catch((thrown: unknown): Answer => {
    if (isOutage(thrown)) throw new AuthUnreachable();
    return { userId: null, error: null };
  });
  if (saysNothing(error)) throw new AuthUnreachable();
  return (!error && userId) || null;
}

/** Who is signed in, once per request, from the verified token. */
export const sessionUserId = cache(() =>
  ask(async (auth) => {
    const { data, error } = await auth.getClaims();
    return { userId: data?.claims?.sub, error };
  }),
);

/** The same, but asks Supabase: a session that was signed out elsewhere no longer counts. */
export const freshUserId = cache(() =>
  ask(async (auth) => {
    const { data, error } = await auth.getUser();
    return { userId: data.user?.id, error };
  }),
);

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
