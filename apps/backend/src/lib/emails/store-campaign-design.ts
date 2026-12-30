import { and, db, eq, inArray, products } from "@workspace/db";
import { emailPathPrefix, type EmailLocale, type StoreCampaignBlock, type StoreCampaignFooter, type StoreCampaignProduct, type StoreCampaignStyle } from "@workspace/emails";
import { formatPricePlain, parseStoreCurrency } from "@workspace/lib";
import { designCouponIds, designLinkedProductIds, designProductIds, isEmailLinkPath, type EmailBlock, type EmailDesign, type EmailLink } from "@workspace/lib/email-campaigns";
import { scopeEmailDesign } from "@workspace/lib/email-campaigns/design/server";
import { pickProductTitle } from "@workspace/lib/orders";
import { listUsableStoreCoupons } from "@workspace/lib/orders/usable-coupons/server";
import { getSocialPlatform } from "@workspace/lib/stores";
import { priceNow } from "./campaign-price.lib";
import { joinUrl, resolveImageUrl, storagePublicUrl } from "./format";
import type { StoreEmailContext } from "./store-brand";

/**
 * A campaign design (F-198) with its ids turned into what the email shows:
 * the store's own pages, products with today's prices, picture addresses and
 * coupon codes. Everything is looked up again for this seller and store.
 */

export type ResolvedDesign = {
  blocks: StoreCampaignBlock[];
  style: StoreCampaignStyle;
  footer: StoreCampaignFooter;
  /** A chosen coupon no longer works (off, over, used up or deleted). */
  missingCoupon: boolean;
};

type EmailProduct = Omit<StoreCampaignProduct, "price" | "oldPrice"> & { price: string | null; oldPrice: string | null };

async function loadProducts(ids: readonly string[], store: StoreEmailContext, locale: EmailLocale): Promise<Map<string, EmailProduct>> {
  if (!ids.length) return new Map();
  const rows = await db.query.products.findMany({
    where: and(inArray(products.id, [...ids]), eq(products.sellerId, store.sellerId)),
    columns: { id: true, sku: true, images: true, price: true },
    with: { productTranslations: { columns: { locale: true, title: true, slug: true } } },
  });
  const { label } = parseStoreCurrency(store.settings);
  const money = (amount: number | null) => (amount ? formatPricePlain(amount, locale, label) : null);
  return new Map(
    rows.map((row) => {
      const translations = row.productTranslations ?? [];
      const titles = translations.map((t) => ({ locale: t.locale, title: t.title ?? "" })).filter((t) => t.title);
      const slug = (translations.find((t) => t.locale === locale && t.slug) ?? translations.find((t) => t.slug))?.slug;
      const { price, oldPrice } = priceNow(row.price);
      return [
        row.id,
        {
          name: pickProductTitle(titles, locale, row.sku, row.id),
          imageUrl: resolveImageUrl(row.images),
          url: storePage(store, locale, slug ? `/products/${encodeURIComponent(slug)}` : "/products"),
          price: money(price),
          oldPrice: money(oldPrice),
        },
      ];
    }),
  );
}

/** A page of the store's site in the email's language. A path that already names a language is kept. */
function storePage(store: StoreEmailContext, locale: EmailLocale, path: string): string {
  const prefix = /^\/(ar|en)(\/|$|\?)/.test(path) ? "" : emailPathPrefix(locale, store.defaultLocale);
  return joinUrl(store.url, path === "/" ? prefix || "/" : `${prefix}${path}`);
}

export async function resolveCampaignDesign(raw: EmailDesign, store: StoreEmailContext, locale: EmailLocale): Promise<ResolvedDesign> {
  const couponIds = designCouponIds(raw);
  const [design, coupons] = await Promise.all([
    scopeEmailDesign(store.sellerId, store.storeId, raw),
    listUsableStoreCoupons({ sellerId: store.sellerId, storeId: store.storeId }, { ids: couponIds }),
  ]);
  const codes = new Map(coupons.map((coupon) => [coupon.id, coupon.code]));
  const items = await loadProducts([...new Set([...designProductIds(design), ...designLinkedProductIds(design)])], store, locale);

  // A page that is gone opens the store's home, never a dead or outside link.
  const href = (link: EmailLink): string => {
    if (link.to === "products") return storePage(store, locale, "/products");
    if (link.to === "product") return (link.productId && items.get(link.productId)?.url) || storePage(store, locale, "/");
    if (link.to === "path" && isEmailLinkPath(link.path)) return storePage(store, locale, link.path);
    return storePage(store, locale, "/");
  };

  const resolve = (block: EmailBlock): StoreCampaignBlock | null => {
    switch (block.type) {
      case "image": {
        const src = block.path ? storagePublicUrl("store-media", block.path) : null;
        return src ? { type: "image", src, alt: block.alt, href: block.link && href(block.link) } : null;
      }
      case "button":
        return block.label ? { type: "button", label: block.label, align: block.align, href: href(block.link) } : null;
      case "products": {
        const shown = block.productIds.flatMap((id) => items.get(id) ?? []);
        return { type: "products", layout: block.layout, items: block.showPrice ? shown : shown.map((item) => ({ ...item, price: null, oldPrice: null })) };
      }
      case "coupon": {
        const code = block.couponId && codes.get(block.couponId);
        return code ? { type: "coupon", code, text: block.text } : null;
      }
      case "social":
        return { type: "social", links: store.social.map((link) => ({ ...link, label: getSocialPlatform(link.platform)?.label[locale] ?? link.platform })) };
      default:
        return block;
    }
  };

  const { note, showContact, showAddress } = design.footer;
  return {
    blocks: design.blocks.flatMap((block) => resolve(block) ?? []),
    style: design.style,
    footer: {
      note,
      email: showContact ? store.contact.email : null,
      phone: showContact ? store.contact.phone : null,
      whatsapp: showContact ? store.contact.whatsapp : null,
      address: showAddress ? store.contact.address : null,
    },
    missingCoupon: coupons.length < couponIds.length,
  };
}
