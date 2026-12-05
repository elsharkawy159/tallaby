import { and, db, eq, isNull, products, productVariants } from "@workspace/db";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { createRateLimiter } from "@workspace/lib/http/rate-limit";
import { getTranslations } from "next-intl/server";
import { addToCart } from "@/actions/cart";
import {
  getRequestStoreSubdomain,
  getStorefrontBySubdomain,
  isStorefrontOfflineForVisitors,
} from "@/lib/storefront.server";
import { souqCartHandoff, type HandoffProduct, type HandoffStore } from "@/lib/souq/souq-cart-handoff.server";
import { souqHandoffSecretKey } from "@/lib/souq/souq-handoff-key.server";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";

/**
 * <store host>/souq/add?t=<token> (F-118e): Tallaby Souq's Buy now / Add to
 * cart lands here. The GET only answers a small page; its POST puts the item
 * into this store's cart (crawlers follow links, so a GET must never add). Reached only
 * through a store host (subdomain or custom domain, lib/storefront-routing.ts);
 * tallaby.com and the Souq host 404 it. Never cached, never indexed.
 */
export const dynamic = "force-dynamic";

// Per server instance (rate-limit.lib.ts). Generous: many shoppers share a carrier IP.
const limiter = createRateLimiter({ limit: 30, windowMs: 60_000 });

async function hostStore(): Promise<HandoffStore | null> {
  // From the request HOST only, never the token or the path.
  const subdomain = await getRequestStoreSubdomain();
  if (!subdomain) return null;
  const store = await getStorefrontBySubdomain(subdomain);
  if (!store) return null;
  return {
    storeId: store.storeId,
    sellerId: store.id,
    subdomain: store.subdomain,
    defaultLocale: store.defaultLocale === "en" ? "en" : "ar",
    offline: await isStorefrontOfflineForVisitors(store),
  };
}

async function product(store: HandoffStore, productId: string, locale: SouqLocale): Promise<HandoffProduct | null> {
  // This seller's, not in Trash; addToCart then checks the host's store shows it (productInStore).
  const row = await db.query.products.findFirst({
    where: and(eq(products.id, productId), eq(products.sellerId, store.sellerId), isNull(products.deletedAt)),
    columns: { id: true },
    with: { productTranslations: { columns: { locale: true, slug: true } } },
  });
  if (!row) return null;
  const slugs = row.productTranslations as { locale: string; slug: string | null }[];
  const slug = slugs.find((t) => t.locale === locale && t.slug)?.slug ?? slugs.find((t) => t.slug)?.slug ?? null;
  if (!slug) return null;
  const [variant] = await db.select({ id: productVariants.id }).from(productVariants).where(eq(productVariants.productId, productId)).limit(1);
  return { slug, hasVariants: Boolean(variant) };
}

async function handle(request: Request, { params }: { params: Promise<{ locale: string; subdomain: string }> }) {
  const { locale: segment, subdomain } = await params;
  const locale: SouqLocale = segment === "en" ? "en" : "ar";
  return souqCartHandoff(request, { subdomain, locale }, {
    key: souqHandoffSecretKey,
    hostStore,
    product,
    addToCart: (input) => addToCart(input),
    allow: (ip) => limiter.check(`souq-add:${ip}`),
    ip: (req) => getClientIp(req.headers),
    now: Date.now,
    texts: async () => {
      const t = await getTranslations({ locale, namespace: "souq.handoff" });
      return { opening: t("opening"), continue: t("continue") };
    },
  });
}

export { handle as GET, handle as POST };

