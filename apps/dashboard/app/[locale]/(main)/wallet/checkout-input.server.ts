import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { db, eq, sellers, users } from "@workspace/db";
import { createSharedRateLimiter } from "@workspace/redis";

/** Top-ups and plan payments share one limit: both open a payment page. */
export const checkoutLimiter = createSharedRateLimiter({ name: "wallet-top-up", limit: 10, windowMs: 10 * 60_000 });

/** Who pays and where the payment page sends them back, for a top-up or a plan payment of the session's seller. */
export async function loadCheckoutInput(seller: { sellerId: string; userId: string }, returnQuery = "") {
  // Name and phone only fill Paymob's bill and receipt (Kashier ignores them): the account's,
  // else the seller's display name and support phone.
  const [user] = await db
    .select({
      email: users.email,
      fullName: users.fullName,
      phone: users.phone,
      sellerName: sellers.displayName,
      sellerPhone: sellers.supportPhone,
    })
    .from(users)
    .leftJoin(sellers, eq(sellers.id, seller.sellerId))
    .where(eq(users.id, seller.userId));
  const origin = (await headers()).get("origin");
  const base = (process.env.NEXT_PUBLIC_SITE_URL || origin || "").replace(/\/$/, "");
  const locale: "ar" | "en" = (await getLocale()) === "en" ? "en" : "ar";
  return {
    sellerId: seller.sellerId,
    actorId: seller.userId,
    email: user?.email ?? null,
    fullName: user?.fullName?.trim() || user?.sellerName?.trim() || null,
    phone: user?.phone?.trim() || user?.sellerPhone?.trim() || null,
    // Arabic is the default locale (no prefix); an English seller comes back to the English page.
    returnUrl: `${base}${locale === "en" ? "/en" : ""}/wallet/top-up${returnQuery}`,
    locale,
  };
}
