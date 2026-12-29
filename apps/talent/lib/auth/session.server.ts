import { cache } from "react";
import { io } from "next/cache";
import { getLocale } from "next-intl/server";
import { getOwnFreelancer, type OwnFreelancer } from "@workspace/lib/freelancers/server";
import { redirect } from "@/i18n/navigation";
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

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) return redirect({ href: "/login", locale: await getLocale() });
  return user;
}

/** Every signed-in page starts here: signed out goes to /login, no profile yet (or a deleted one) goes to /welcome. */
export async function requireFreelancer(): Promise<{ userId: string; email: string; freelancer: OwnFreelancer }> {
  const user = await requireUser();
  const freelancer = await ownFreelancer(user.id);
  if (!freelancer) return redirect({ href: "/welcome", locale: await getLocale() });
  return { userId: user.id, email: user.email, freelancer };
}

/** For /welcome, which is only for people without a profile. */
export async function requireNewFreelancer(): Promise<SessionUser> {
  const user = await requireUser();
  if (await ownFreelancer(user.id)) return redirect({ href: "/dashboard", locale: await getLocale() });
  return user;
}
