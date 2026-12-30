import { cookies } from "next/headers";
import { affiliateSessionEmail } from "@workspace/lib/store-affiliates/server";

/** Host-only on affiliate.<root>: no store and no other Tallaby site gets it. */
export const AFFILIATE_SESSION_COOKIE = "tallaby_affiliate_session";

/** The signed-in affiliate's email, from the session only. */
export async function currentAffiliateEmail(): Promise<string | null> {
  return affiliateSessionEmail((await cookies()).get(AFFILIATE_SESSION_COOKIE)?.value);
}
