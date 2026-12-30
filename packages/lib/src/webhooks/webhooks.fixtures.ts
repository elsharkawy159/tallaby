/**
 * Test-only rows for the public API and webhook suites (ROADMAP.md F-17a,
 * F-17c): a seller on Pro (F-204) with one store, a product, an order and its customer. Never
 * imported by app code. Deleting the auth users (createAuthUsers' afterAll)
 * cascades everything.
 */
import { randomInt, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { db } from "@workspace/db";
import * as s from "@workspace/db/schema";
import { createAuthUsers } from "../../../db/src/testing/auth-users";

export type ApiTenant = {
  sellerId: string;
  storeId: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  productId: string;
  variantId: string;
  orderId: string;
};

export async function insertOrder(tenant: Pick<ApiTenant, "sellerId" | "storeId" | "buyerId" | "productId">, values: Partial<typeof s.orders.$inferInsert> = {}) {
  return db.transaction(async (tx) => {
    const [address] = await tx
      .select({ id: s.userAddresses.id })
      .from(s.userAddresses)
      .where(eq(s.userAddresses.userId, tenant.buyerId))
      .limit(1);
    const [order] = await tx
      .insert(s.orders)
      .values({
        orderNumber: `API-${randomUUID().slice(0, 12)}`,
        userId: tenant.buyerId,
        storeId: tenant.storeId,
        orderSource: "storefront",
        subtotal: "250.00",
        totalAmount: "250.00",
        currency: "SAR",
        paymentMethod: "cash_on_delivery",
        shippingAddressId: address?.id ?? null,
        ...values,
      })
      .returning({ id: s.orders.id });
    const line = {
      orderId: order!.id,
      productId: tenant.productId,
      sellerId: tenant.sellerId,
      sku: "api-1",
      productName: "Cotton shirt",
      price: "125.00",
      subtotal: "125.00",
      total: "125.00",
      commissionAmount: "0",
      commissionRate: 0,
      sellerEarning: "125.00",
      currency: "SAR",
    };
    await tx.insert(s.orderItems).values([line, line]);
    return order!.id;
  });
}

/** Prices are in SAR, so a test sees an assumed EGP at once. */
export async function createApiTenant(label: string): Promise<ApiTenant> {
  const sellerId = randomUUID();
  const buyerId = randomUUID();
  const slug = `api-${label}-${sellerId.slice(0, 8)}`;
  const buyerPhone = `010${randomInt(10_000_000, 99_999_999)}`;
  const buyerName = `Mona ${label}`;
  await createAuthUsers(sellerId, buyerId);
  await db.insert(s.users).values([
    { id: sellerId, isGuest: false, role: "seller" },
    { id: buyerId, isGuest: false, role: "customer", fullName: buyerName },
  ]);
  await db.insert(s.sellers).values({ id: sellerId, businessName: slug, displayName: slug, slug, subdomain: slug, supportEmail: "api@example.com", status: "approved", plan: "pro" });
  const [store] = await db
    .update(s.stores)
    .set({ settings: { currency: "SAR", currencyLabel: "SAR" } })
    .where(and(eq(s.stores.sellerId, sellerId), eq(s.stores.isPrimary, true)))
    .returning({ id: s.stores.id });
  const storeId = store!.id;
  await db.insert(s.userAddresses).values({
    userId: buyerId,
    fullName: buyerName,
    phone: buyerPhone,
    addressLine1: "1 Secret St",
    city: "Nasr City",
    state: "Cairo",
    postalCode: "11765",
  });

  const [category] = await db.select({ id: s.categories.id }).from(s.categories).limit(1);
  const [product] = await db
    .insert(s.products)
    .values({ sellerId, storeId, categoryId: category!.id, status: "active", quantity: "10", sku: slug, price: { list: 125, base: 125, final: 125 }, images: ["a/b.webp"] })
    .returning({ id: s.products.id });
  const productId = product!.id;
  await db.insert(s.productTranslations).values([
    { productId, locale: "en", title: "Cotton shirt", slug },
    { productId, locale: "ar", title: "قميص قطن", slug },
  ]);
  const [variant] = await db
    .insert(s.productVariants)
    .values({ productId, title: "M", option1: "M", stock: 5, sku: `${slug}-m`, price: { list: 125, base: 125, final: 125 } })
    .returning({ id: s.productVariants.id });
  const tenant = { sellerId, storeId, buyerId, buyerName, buyerPhone, productId, variantId: variant!.id };
  return { ...tenant, orderId: await insertOrder(tenant) };
}
