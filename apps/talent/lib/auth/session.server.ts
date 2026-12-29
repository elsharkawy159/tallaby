import { cache } from "react";
import { cookies } from "next/headers";
import { io } from "next/cache";
import { getLocale } from "next-intl/server";
import { getOwnFreelancer, getTalentClient, type OwnFreelancer, type TalentClient } from "@workspace/lib/freelancers/server";
import { redirect } from "@/i18n/navigation";
import { pickSide, readSide, SIDE_COOKIE, type Side } from "@/lib/side.lib";
import { createClient } from "@/supabase/server";

type SessionUser = { id: string; email: string };

/** Who is signed in, once per request, from the verified token. Any failure reads as signed out. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  // The token's expiry is checked against the clock, so never while prerendering.
  await io();
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getClaims();
    const id = data?.claims.sub;
    return error || !id ? null : { id, email: data.claims.email ?? "" };
  } catch {
    return null;
  }
});

/** For server actions, which answer instead of redirecting. */
export const sessionUserId = async (): Promise<string | null> => (await getSessionUser())?.id ?? null;

const ownFreelancer = cache(getOwnFreelancer);
const ownClient = cache(getTalentClient);

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) return redirect({ href: "/login", locale: await getLocale() });
  return user;
}

export type Member = { userId: string; email: string; freelancer: OwnFreelancer | null; client: TalentClient | null; side: Side };

/** Every signed-in page starts here: signed out goes to /login, neither a freelancer nor a client yet goes to /welcome. */
export async function requireMember(): Promise<Member> {
  const user = await requireUser();
  const [freelancer, client, store] = await Promise.all([ownFreelancer(user.id), ownClient(user.id), cookies()]);
  const side = pickSide({ work: freelancer !== null, hire: client !== null }, readSide(store.get(SIDE_COOKIE)?.value));
  if (!side) return redirect({ href: "/welcome", locale: await getLocale() });
  return { userId: user.id, email: user.email, freelancer, client, side };
}

/** The pages of the working side. A client who isn't a freelancer is offered to become one. */
export async function requireFreelancer(): Promise<Member & { freelancer: OwnFreelancer }> {
  const member = await requireMember();
  const { freelancer } = member;
  if (!freelancer) return redirect({ href: "/welcome?as=work", locale: await getLocale() });
  return { ...member, freelancer };
}

/** The pages of the hiring side. A freelancer who doesn't hire yet is offered to. */
export async function requireClient(): Promise<Member & { client: TalentClient }> {
  const member = await requireMember();
  const { client } = member;
  if (!client) return redirect({ href: "/welcome?as=hire", locale: await getLocale() });
  return { ...member, client };
}

/** For /welcome: which side is being added, or null while nothing is picked. A side the person has leads to the overview. */
export async function requireNewSide(asked: Side | null): Promise<Side | null> {
  const user = await requireUser();
  const [freelancer, client] = await Promise.all([ownFreelancer(user.id), ownClient(user.id)]);
  const has = { work: freelancer !== null, hire: client !== null };
  if (asked ? has[asked] : has.work || has.hire) return redirect({ href: "/dashboard", locale: await getLocale() });
  return asked;
}
