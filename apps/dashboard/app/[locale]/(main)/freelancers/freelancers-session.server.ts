import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { withQuery } from "@/lib/auth/after-signup.lib";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import type { FreelancerLinkPath } from "./freelancer-link.lib";

/** The session's own seller account for a Freelancers page. Staff without one are sent to sign up, as on /earn, and come back to `next`. */
export async function freelancersSellerId(next?: FreelancerLinkPath | null): Promise<string> {
  const seller = await requireSeller().catch((error) => error);
  if (isAccessError(seller)) redirect({ href: withQuery(seller.code === "no_seller" ? "/signup" : "/login", { next: next ?? undefined }), locale: await getLocale() });
  if (seller instanceof Error) throw seller;
  return seller.sellerId;
}
