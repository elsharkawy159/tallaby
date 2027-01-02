"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { noteSignIn } from "@workspace/lib/notifications/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { redirect } from "@/i18n/navigation";
import { authError, readEmail, type AuthError } from "@/lib/auth/auth.lib";
import { nextPath } from "@/lib/auth/page-access.lib";
import { createClient } from "@/supabase/server";

/** Sign-in for the hiring team, with the Tallaby account they already have. It makes no account and gives no access: that comes from Team & roles. */
const TEN_MINUTES = 10 * 60_000;
const perAccount = createSharedRateLimiter({ name: "careers-login", limit: 10, windowMs: TEN_MINUTES });
const perAddress = createSharedRateLimiter({ name: "careers-login-ip", limit: 60, windowMs: TEN_MINUTES });

export async function logIn(input: { email: string; password: string; next?: string | null }): Promise<{ error: AuthError }> {
  const email = readEmail(input?.email);
  if (!email) return { error: "invalid_email" };
  const ip = getClientIp(await headers()) ?? "unknown";
  if (!(await perAddress.consume(ip)).ok || !(await perAccount.consume(`${ip}:${email}`)).ok) return { error: "rate_limited" };
  const { data, error } = await (await createClient()).auth.signInWithPassword({ email, password: String(input.password) });
  if (!error) {
    noteSignIn(after, "careers", data.user.id);
    return redirect({ href: nextPath(input.next), locale: await getLocale() });
  }
  const key = authError(error);
  if (key === "generic") logServerError("careers", "login failed", {}, error);
  return { error: key };
}

/** This browser only. The session is shared, so it ends in the seller dashboard here too. */
export async function signOut(): Promise<void> {
  await (await createClient()).auth.signOut({ scope: "local" });
  redirect({ href: "/login", locale: await getLocale() });
}
