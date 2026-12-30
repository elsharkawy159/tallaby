import { cache } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { getLocale } from "next-intl/server";
import type { Access } from "@workspace/lib/careers";
import { candidateFromSession, getAccess } from "@workspace/lib/careers/server";
import { redirect } from "@/i18n/navigation";
import { createClient } from "@/supabase/server";
import { SESSION_ENDED } from "./page-access.lib";

/* The team signs in with their Tallaby account; an applicant with a code we email. Neither can stand in for the other. */

/** The team member's user id from the verified token, once per request. Null when signed out; throws when Supabase couldn't say, so an outage never reads as "your session ended". */
export const sessionUserId = cache(async (): Promise<string | null> => {
  // The token's expiry is checked against the clock, so never while prerendering.
  await io();
  const { data, error } = await (await createClient()).auth.getClaims();
  if (error && (!error.status || error.status >= 500 || error.status === 429) && error.name !== "AuthSessionMissingError") throw new Error("Supabase Auth couldn't be asked");
  return (!error && data?.claims.sub) || null;
});

/** What the signed-in person may do, or null: signed out, or not on the team. */
export const currentAccess = cache(async (): Promise<Access | null> => {
  const userId = await sessionUserId();
  return userId ? getAccess(userId) : null;
});

/** Every team page starts here. Someone signed in who isn't on the team is told so. */
export async function requireAccess(): Promise<Access> {
  const access = await currentAccess();
  return access ?? redirect({ href: (await sessionUserId()) ? "/no-access" : SESSION_ENDED, locale: await getLocale() });
}

/** Host-only on careers.<root>: no store and no other Tallaby site gets it. */
export const CANDIDATE_COOKIE = "tallaby_candidate_session";

/** The applicant whose code opened this browser. */
export const currentCandidate = cache(async () => candidateFromSession((await cookies()).get(CANDIDATE_COOKIE)?.value));
