import { subdomainFromName } from "@workspace/lib/storefront";

/**
 * The store address follows the brand name until the seller makes it their
 * own: it is rewritten only while it is empty or still the last value filled
 * from the name. Returns the new address, or null to leave it alone (typed by
 * the seller, a picked suggestion, or the link claimed on tallaby.com).
 */
export function addressFromBrandName(brandName: string, address: string, lastFilled: string): string | null {
  if (address && address !== lastFilled) return null;
  return subdomainFromName(brandName);
}
