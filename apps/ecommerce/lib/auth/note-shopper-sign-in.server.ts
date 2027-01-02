import { headers } from "next/headers";
import { after } from "next/server";
import { logServerError } from "@workspace/db/log";
import { recordProductSignIn } from "@workspace/lib/notifications/server";
import { getStorefrontBySubdomain, getSubdomainOfHost } from "@/lib/storefront.server";

/**
 * Tells the admin that a shopper signed in, on a store or on the marketplace
 * (ROADMAP.md F-215). `storeHost`: the store a Google sign-in goes back to; the
 * request's own host without it. Runs after the answer is sent and never
 * throws: a sign-in must not notice it.
 */
export async function noteShopperSignIn(userId: string | null | undefined, storeHost?: string): Promise<void> {
  if (!userId) return;
  try {
    const host = storeHost ?? (await headers()).get("host");
    after(async () => {
      try {
        const subdomain = await getSubdomainOfHost(host);
        const store = subdomain ? await getStorefrontBySubdomain(subdomain) : null;
        await recordProductSignIn({ product: subdomain ? "stores" : "marketplace", userId, storeId: store?.storeId });
      } catch (error) {
        logServerError("admin", "shopper sign-in was not noted", {}, error);
      }
    });
  } catch (error) {
    logServerError("admin", "shopper sign-in was not noted", {}, error);
  }
}
