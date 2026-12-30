"use server";

import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { submitApplication, type ApplyResult } from "@workspace/lib/careers/server";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { createSharedRateLimiter } from "@workspace/redis";
import { readEmail } from "@/lib/auth/auth.lib";

const HOUR = 60 * 60_000;
// Many people can share one address (mobile networks, a university), so it allows more than one person needs.
const perAddress = createSharedRateLimiter({ name: "careers-apply-ip", limit: 40, windowMs: HOUR });
const perEmail = createSharedRateLimiter({ name: "careers-apply-email", limit: 15, windowMs: 24 * HOUR });

export type ApplyAnswer = ApplyResult | { ok: false; error: "rate_limited" | "generic" };

/** `extra` is a field people never see: only a form-filling bot writes in it, and it gets the usual answer. */
export async function apply(input: { email: string; extra: string } & Record<string, unknown>): Promise<ApplyAnswer> {
  try {
    if (input?.extra) return { ok: true };
    if (!(await perAddress.consume(getClientIp(await headers()) ?? "unknown")).ok) return { ok: false, error: "rate_limited" };
    const email = readEmail(input?.email);
    if (email && !(await perEmail.consume(email)).ok) return { ok: false, error: "rate_limited" };
    return await submitApplication({ ...input, locale: await getLocale() });
  } catch (error) {
    // Nothing of what they typed.
    logServerError("careers", "application failed", { slug: String(input?.slug).slice(0, 80) }, error);
    return { ok: false, error: "generic" };
  }
}
