import { createSharedRateLimiter } from "@workspace/redis";
import { contactFreelancer, type ContactResult } from "@workspace/lib/freelancers/server";

/** Enough to compare freelancers, too few to collect everyone's number. One count for the route and the action. */
const contactLimiter = createSharedRateLimiter({ name: "freelancer-contact", limit: 30, windowMs: 60 * 60_000 });

/** `contactFreelancer` (ROADMAP.md F-182) under the seller's hourly limit. `sellerId` comes from the session. */
export async function contactWithinLimit(
  sellerId: string,
  input: Parameters<typeof contactFreelancer>[1],
): Promise<ContactResult | { success: false; error: "busy" }> {
  if (!(await contactLimiter.consume(sellerId)).ok) return { success: false, error: "busy" };
  return contactFreelancer(sellerId, input);
}
