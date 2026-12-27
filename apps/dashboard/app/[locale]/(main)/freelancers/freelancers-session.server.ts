import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";

/** The session's own seller account for a Freelancers page. Staff without one are sent to sign up, as on /earn. */
export async function freelancersSellerId(): Promise<string> {
  const seller = await requireSeller().catch((error) => error);
  if (isAccessError(seller)) redirect({ href: seller.code === "no_seller" ? "/signup" : "/login", locale: await getLocale() });
  if (seller instanceof Error) throw seller;
  return seller.sellerId;
}
