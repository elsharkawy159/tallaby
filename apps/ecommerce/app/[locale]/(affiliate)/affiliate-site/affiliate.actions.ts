"use server";

import { cookies, headers } from "next/headers";
import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { z } from "zod";
import { logServerError } from "@workspace/db/log";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { sendAffiliateSignInCodeEmail } from "@workspace/lib/orders";
import { AFFILIATE_SESSION_DAYS, createAffiliateSignInCode, endAffiliateSession, signInAffiliate } from "@workspace/lib/store-affiliates/server";
import { isAffiliateHost } from "@workspace/lib/storefront/platform-hosts";
import { createSharedRateLimiter } from "@workspace/redis";
import { AFFILIATE_SESSION_COOKIE } from "./affiliate-session.server";

/**
 * Sign-in on affiliate.<root> with an emailed code (F-199). No answer says whether an email is an
 * affiliate's: the code is made and sent after the response, and every failed code reads the same.
 */
export type SignInError = "email" | "wrongCode" | "rateLimited" | "generic";
export type SignInResult = { success: true } | { success: false; error: SignInError };

const emailSchema = z.string().trim().toLowerCase().max(320).pipe(z.email());
const sendLimiter = createSharedRateLimiter({ name: "affiliate-code-send", limit: 10, windowMs: 15 * 60_000 });
const checkLimiter = createSharedRateLimiter({ name: "affiliate-code-check", limit: 20, windowMs: 15 * 60_000 });

const fail = (error: SignInError): SignInResult => ({ success: false, error });

/** The secret and the visitor's address, or null outside affiliate.<root>. */
async function requestContext() {
  const h = await headers();
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret) logServerError("affiliates", "sign-in not configured (INTERNAL_API_SECRET missing)");
  return secret && isAffiliateHost(h.get("host")) ? { secret, ip: getClientIp(h) ?? "unknown" } : null;
}

export async function sendSignInCode(email: unknown): Promise<SignInResult> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return fail("email");
  const context = await requestContext();
  if (!context) return fail("generic");
  if (!(await sendLimiter.consume(context.ip)).ok) return fail("rateLimited");
  const locale = await getLocale();
  after(async () => {
    try {
      const created = await createAffiliateSignInCode(parsed.data, context.secret);
      if (created) await sendAffiliateSignInCodeEmail({ codeId: created.id, code: created.code, locale });
    } catch (error) {
      logServerError("affiliates", "sign-in code not sent", {}, error);
    }
  });
  return { success: true };
}

export async function signIn(email: unknown, code: unknown): Promise<SignInResult> {
  const parsed = emailSchema.safeParse(email);
  const digits = typeof code === "string" ? code.trim() : "";
  if (!parsed.success || !/^\d{6}$/.test(digits)) return fail("wrongCode");
  try {
    const context = await requestContext();
    if (!context) return fail("generic");
    if (!(await checkLimiter.consume(context.ip)).ok) return fail("rateLimited");
    const session = await signInAffiliate(parsed.data, digits, context.secret);
    if (typeof session === "string") return fail("wrongCode");
    (await cookies()).set(AFFILIATE_SESSION_COOKIE, session.token, {
      maxAge: AFFILIATE_SESSION_DAYS * 86_400,
      path: "/",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return { success: true };
  } catch (error) {
    logServerError("affiliates", "sign-in failed", {}, error);
    return fail("generic");
  }
}

export async function signOut(): Promise<void> {
  const store = await cookies();
  const token = store.get(AFFILIATE_SESSION_COOKIE)?.value;
  store.delete(AFFILIATE_SESSION_COOKIE);
  if (token) await endAffiliateSession(token);
}
