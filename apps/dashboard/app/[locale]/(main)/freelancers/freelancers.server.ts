"use server";

import { reportFreelancer } from "@workspace/lib/freelancers/server";
import { isAccessError, requireSeller, type SellerContext } from "@/lib/auth/require-seller.server";
import { contactWithinLimit } from "@/lib/freelancers/contact.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import type { FreelancerActionError, ReportFreelancerResult, RevealContactResult } from "./freelancers.dto";

/**
 * Freelancers (ROADMAP.md F-182): call or email a freelancer, and
 * report. The seller comes from the session, never from the client; the shared
 * functions validate every id.
 */

type Failed = { success: false; messageKey: FreelancerActionError };
const fail = (messageKey: FreelancerActionError): Failed => ({ success: false, messageKey });

const reportLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 60_000 });

async function asSeller<T>(what: string, run: (seller: SellerContext) => Promise<T | Failed>, write = true): Promise<T | Failed> {
  try {
    return await run(await requireSeller(write ? { forWrite: true, verifiedSession: true } : {}));
  } catch (error) {
    if (isAccessError(error)) return fail("suspended");
    console.error(`[freelancers] ${what} failed`, error);
    return fail("generic");
  }
}

/** The `tel:` or `mailto:` address, after recording the contact. WhatsApp and Telegram go through /api/freelancers/contact. */
export async function revealContactAction(input: { freelancerId: string; serviceId: string | null; channel: "phone" | "email"; message: string }): Promise<RevealContactResult> {
  if (input.channel !== "phone" && input.channel !== "email") return fail("invalidInput");
  return asSeller<RevealContactResult>(
    "contact",
    async ({ sellerId }) => {
      const result = await contactWithinLimit(sellerId, {
        freelancerId: input.freelancerId,
        serviceId: input.serviceId,
        channel: input.channel,
        message: String(input.message),
      });
      return result.success ? result : fail(result.error === "busy" ? "busy" : "notFound");
    },
    false,
  );
}

export async function reportFreelancerAction(input: { freelancerId: string; serviceId: string | null; reason: string }): Promise<ReportFreelancerResult> {
  return asSeller<ReportFreelancerResult>("report", async ({ sellerId }) => {
    if (!reportLimiter.check(`freelancer-report:${sellerId}`)) return fail("busy");
    const result = await reportFreelancer(sellerId, { freelancerId: input.freelancerId, serviceId: input.serviceId, reason: String(input.reason) });
    if (!result.success) return fail(result.error === "not_found" ? "notFound" : "invalidInput");
    return { success: true, messageKey: result.created ? "reported" : "alreadyReported" };
  });
}
