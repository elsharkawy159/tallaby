"use server";

import { getUser } from "./auth";
import { getCheckoutData } from "./checkout";
import { getAddresses } from "./customer";
import { isRequestStoreOffline } from "@/lib/storefront.server";

/**
 * What the checkout page loads, for the checkout drawn on a product page
 * ("Buy from the same page", F-128b). The same reads for the same session and
 * store host; the order itself still goes through `createOrder`.
 */
export async function loadPageCheckout() {
  if (await isRequestStoreOffline()) return null;
  const [result, addressesResult, user] = await Promise.all([getCheckoutData(), getAddresses(), getUser()]);
  if (!result.success || !result.data) return null;
  const addresses = addressesResult.success ? (addressesResult.data ?? []) : [];
  return {
    checkoutData: result.data,
    addresses,
    defaultAddress: addresses.find((address) => address.isDefault) ?? null,
    isLoggedIn: Boolean(user?.user?.id),
  };
}
