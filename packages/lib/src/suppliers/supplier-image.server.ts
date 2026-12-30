import { downloadImage } from "../integrations/shopify.lib";

/** Fetches a product photo from one of the supplier's own hosts: https, no other port, no sign-in, no redirect. */
export async function fetchSupplierImage(rawUrl: string, hosts: readonly string[], options: { fetchImpl?: typeof fetch } = {}) {
  const url = URL.canParse(rawUrl) ? new URL(rawUrl) : null;
  if (!url || url.protocol !== "https:" || !hosts.includes(url.hostname) || url.username || url.password || url.port) {
    return { ok: false as const, reason: "host_not_allowed" };
  }
  return downloadImage(url.toString(), options);
}
