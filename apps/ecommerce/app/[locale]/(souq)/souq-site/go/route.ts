import { db, eq, products, productVariants } from "@workspace/db";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { createRateLimiter } from "@workspace/lib/http/rate-limit";
import { parseCustomerFields } from "@workspace/lib/products/customer-fields";
import { getSouqProductRef } from "@workspace/lib/souq/server";
import { souqHandoffSecretKey } from "@/lib/souq/souq-handoff-key.server";
import { souqGo, type SouqGoProduct } from "@/lib/souq/souq-go.server";
import type { SouqLocale } from "@/lib/souq/souq-links.lib";

/**
 * souq.tallaby.com/go?s=<store>&p=<slug>[&v=<variant>]&q=<n>[&buy=1] (F-118e):
 * signs the cart handoff and sends the shopper to the store. Only the Souq
 * host reaches it (lib/souq-routing.ts); never cached, never indexed.
 */
export const dynamic = "force-dynamic";

// Per server instance, like the other limiters (rate-limit.lib.ts): a shopper clicks a few times a minute.
const limiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

async function findProduct(subdomain: string, slug: string, locale: SouqLocale): Promise<SouqGoProduct | null> {
  const ref = await getSouqProductRef(subdomain, slug, locale);
  if (!ref) return null;
  const [row, variants] = await Promise.all([
    db.query.products.findFirst({
      where: eq(products.id, ref.productId),
      columns: { trackStock: true, customerFields: true },
    }),
    db
      .select({ id: productVariants.id, isDefault: productVariants.isDefault, stock: productVariants.stock })
      .from(productVariants)
      .where(eq(productVariants.productId, ref.productId)),
  ]);
  if (!row) return null;
  return {
    productId: ref.productId,
    store: ref.store,
    trackStock: row.trackStock !== false,
    variants: variants.map((v) => ({ id: v.id.toLowerCase(), isDefault: v.isDefault === true, stock: Number(v.stock ?? 0) })),
    hasCustomerFields: parseCustomerFields(row.customerFields).length > 0,
  };
}

export async function GET(request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return souqGo(request, locale === "en" ? "en" : "ar", {
    findProduct,
    key: souqHandoffSecretKey,
    allow: (ip) => limiter.check(`souq-go:${ip}`),
    ip: (req) => getClientIp(req.headers),
    now: Date.now,
  });
}
