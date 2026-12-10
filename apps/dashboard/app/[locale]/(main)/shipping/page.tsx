import { permanentRedirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

// Redirect page: answers with a real HTTP 308, which a streamed boundary would turn into a client-side redirect.
export const instant = false;

/** Delivery tracking moved under Orders & Shipping (PLAN.md §7.2, P3-06). */
export default async function ShippingRedirect() {
  permanentRedirect({ href: "/orders/delivery", locale: await getLocale() });
}
