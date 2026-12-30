"use server";

import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { joinPartners, updatePartnerSettings } from "@workspace/lib/partners/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { redirect } from "@/i18n/navigation";
import { sessionUserId } from "@/lib/auth/session.server";

export type JoinError = "invalid_input" | "not_open" | "closed" | "signed_out" | "rate_limited" | "generic";

const joins = createSharedRateLimiter({ name: "partners-join", limit: 20, windowMs: 10 * 60_000 });

/** Accepts the terms and opens the dashboard. Who may join, and what they must fill in, is up to `joinPartners`. */
export async function join(input: { name?: string; phone?: string; acceptTerms: boolean }): Promise<{ error: JoinError }> {
  const userId = await sessionUserId();
  if (!userId) return { error: "signed_out" };
  const locale = await getLocale();
  try {
    if (!(await joins.consume(userId)).ok) return { error: "rate_limited" };
    const joined = await joinPartners(userId, input);
    if (!joined.success) return { error: joined.error };
  } catch (error) {
    logServerError("referrals", "joining failed", { userId }, error);
    return { error: "generic" };
  }
  // Emails follow the language they joined in. They have joined either way, and Settings can change it.
  await updatePartnerSettings(userId, { locale }).catch((error) => logServerError("referrals", "saving the language failed", { userId }, error));
  return redirect({ href: "/overview", locale });
}
