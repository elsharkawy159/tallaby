import { logServerError } from "@workspace/db/log";
import { fetchPublicImage } from "@workspace/lib/agents/server";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { renderLogoCard } from "@/lib/share-image/logo-card.server";
import { SHARE_IMAGE_TYPE } from "@/lib/share-image/share-image.lib";
import { getRequestStoreBranding } from "@/lib/store-app.server";

const MAX_BYTES = 15 * 1024 * 1024;
const SHORT_CACHE = "public, max-age=300";

/**
 * `/share-card.jpg` on a store host: the store's logo as its link preview
 * image, used while the seller has uploaded no share image (storeShareImage in
 * lib/store-seo). The store comes from the host only, and the logo may be any
 * link its seller saved, hence the guarded fetch. A logo that can't be drawn
 * (SVG) redirects to itself. Not a store host, or no logo → 404. The metadata
 * adds `?v=` from the logo, so a new logo gets a new URL.
 */
export async function GET(request: Request) {
  const logo = (await getRequestStoreBranding())?.store.logoUrl;
  const url = logo ? getPublicUrl(logo, "sellers") : "";
  if (!/^https:\/\//i.test(url)) return new Response("Not found", { status: 404, headers: { "Cache-Control": SHORT_CACHE } });

  try {
    const { bytes } = await fetchPublicImage(url, { maxBytes: MAX_BYTES, timeoutMs: 10_000 });
    const card = await renderLogoCard(bytes);
    return new Response(new Uint8Array(card), {
      headers: {
        "Content-Type": SHARE_IMAGE_TYPE,
        "Content-Length": String(card.byteLength),
        "Cache-Control": new URL(request.url).searchParams.has("v") ? "public, max-age=31536000, immutable" : "public, max-age=3600",
      },
    });
  } catch (error) {
    logServerError("image", "store share card fell back to the logo", { url }, error);
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": SHORT_CACHE } });
  }
}
