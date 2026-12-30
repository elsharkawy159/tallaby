"use server";

import { cookies, headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { latinDigits } from "@workspace/lib/careers";
import { answerInterview as saveInterviewAnswer, CANDIDATE_SESSION_DAYS, createCandidateCode, endCandidateSession, eraseOwnData, signInCandidate, withdrawApplication } from "@workspace/lib/careers/server";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { sendCareersSignInCodeEmail } from "@workspace/lib/orders";
import { createSharedRateLimiter } from "@workspace/redis";
import { redirect } from "@/i18n/navigation";
import { readEmail } from "@/lib/auth/auth.lib";
import { CANDIDATE_COOKIE, currentCandidate } from "@/lib/auth/session.server";

/**
 * An applicant's own pages, opened with an emailed code. No answer says whether
 * an email has applied: the code is made and sent after the response, and every
 * code that doesn't open reads the same.
 */
export type CandidateError = "email" | "wrong_code" | "rate_limited" | "signed_out" | "hired" | "changed" | "generic";
export type CandidateResult = { error: CandidateError | null };

const QUARTER = 15 * 60_000;
const sends = createSharedRateLimiter({ name: "careers-code-send", limit: 10, windowMs: QUARTER });
const checks = createSharedRateLimiter({ name: "careers-code-check", limit: 20, windowMs: QUARTER });
const answers = createSharedRateLimiter({ name: "careers-interview-answer", limit: 20, windowMs: QUARTER });

function codeSecret(): string {
  const secret = process.env.INTERNAL_API_SECRET;
  if (!secret) throw new Error("INTERNAL_API_SECRET missing: applicants can't sign in");
  return secret;
}
const clientIp = async () => getClientIp(await headers()) ?? "unknown";

async function answer(what: string, work: () => Promise<CandidateResult>): Promise<CandidateResult> {
  try {
    return await work();
  } catch (error) {
    unstable_rethrow(error);
    logServerError("careers", `${what} failed`, {}, error);
    return { error: "generic" };
  }
}

export const sendCode = async (input: string) =>
  answer("sign-in code", async () => {
    const email = readEmail(input);
    if (!email) return { error: "email" };
    const secret = codeSecret();
    if (!(await sends.consume(await clientIp())).ok) return { error: "rate_limited" };
    const locale = await getLocale();
    after(async () => {
      try {
        const made = await createCandidateCode(email, secret);
        if (made) await sendCareersSignInCodeEmail({ codeId: made.id, code: made.code, locale });
      } catch (error) {
        logServerError("careers", "sign-in code not sent", {}, error);
      }
    });
    return { error: null };
  });

export const openWithCode = async (input: { email: string; code: string }) =>
  answer("candidate sign-in", async () => {
    const [email, code] = [readEmail(input?.email), latinDigits(String(input?.code)).replace(/\s/g, "")];
    if (!email || !/^\d{6}$/.test(code)) return { error: "wrong_code" };
    const secret = codeSecret();
    if (!(await checks.consume(await clientIp())).ok) return { error: "rate_limited" };
    const session = await signInCandidate(email, code, secret);
    if (!session) return { error: "wrong_code" };
    (await cookies()).set(CANDIDATE_COOKIE, session.token, { maxAge: CANDIDATE_SESSION_DAYS * 86_400, path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
    return { error: null };
  });

async function leave() {
  const store = await cookies();
  const token = store.get(CANDIDATE_COOKIE)?.value;
  store.delete(CANDIDATE_COOKIE);
  if (token) await endCandidateSession(token);
}

export async function leaveApplications(): Promise<void> {
  await leave();
  redirect({ href: "/my-applications", locale: await getLocale() });
}

export const withdraw = async (id: string) =>
  answer("withdrawal", async () => {
    const candidate = await currentCandidate();
    if (!candidate) return { error: "signed_out" };
    const result = await withdrawApplication(candidate.id, id);
    return { error: result.ok ? null : result.error === "hired" ? "hired" : "generic" };
  });

export const answerInterview = async (input: { id: string; sequence: number; reply: "confirmed" | "change"; note: string }) =>
  answer("interview answer", async () => {
    const candidate = await currentCandidate();
    if (!candidate) return { error: "signed_out" };
    if (!(await answers.consume(candidate.id)).ok) return { error: "rate_limited" };
    const result = await saveInterviewAnswer(candidate.id, input?.id, input);
    return { error: result.ok ? null : result.error === "stale" ? "changed" : "generic" };
  });

/** Everything they sent, for good. */
export const eraseMyData = async () =>
  answer("erasing own data", async () => {
    const candidate = await currentCandidate();
    if (!candidate) return { error: "signed_out" };
    const result = await eraseOwnData(candidate.id);
    if (!result.ok) return { error: result.error === "hired" ? "hired" : "generic" };
    await leave();
    return redirect({ href: "/my-applications?notice=erased", locale: await getLocale() });
  });
