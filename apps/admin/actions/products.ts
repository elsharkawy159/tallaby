"use server";

import { unstable_rethrow } from "next/navigation";
import { db } from "@workspace/db";
import {
  products,
  productTranslations,
  productVariants,
  reviews,
} from "@workspace/db";
import { eq, and, desc, sql, inArray } from "drizzle-orm";
import { ADMIN_DEFAULT_REASON, changedFields } from "@workspace/lib/admin";
import { COUNTED_EGP_ORDER, COUNTED_ORDER, writeAdminAudit, type Queryable } from "@workspace/lib/admin/server";
import { getAdminUser } from "./auth";
import { validateAdminAccess } from "@/lib/auth/admin-auth";
import {
  applyInvalidation,
  invalidateProduct,
  mergeInvalidations,
  type ProductCacheSnapshot,
} from "@workspace/cache";
import { syncProductRating, syncSellerRating } from "@workspace/db/reviews";
import {
  adjustCategoryProductCount,
  syncCategoryProductCountForProductChange,
  syncCategoryProductCountForProductMutation,
} from "@workspace/db/categories";
import { syncProductVariants } from "@workspace/db/products";
import { resolveProductSlug } from "@workspace/lib/products/slug/server";
import { categoryMatchesProductType } from "@workspace/lib/products/category-kind";
import { loadCategoryKind } from "@workspace/lib/products/category-kind/server";
import {
  normalizeNullablePrice,
  normalizePrice,
} from "@workspace/lib";

/** Where a product's audit row belongs: its seller and store. */
const productAuditScope = (product: { id: string; sellerId: string; storeId?: string | null }) => ({
  sellerId: product.sellerId,
  storeId: product.storeId ?? null,
  targetType: "product",
  targetId: product.id,
});

/** The variant fields the admin form edits, one key per variant, for the audit row. */
async function variantsForAudit(q: Queryable, productId: string): Promise<Record<string, unknown>> {
  const rows = await q
    .select({
      id: productVariants.id,
      title: productVariants.title,
      sku: productVariants.sku,
      price: productVariants.price,
      stock: productVariants.stock,
      imageUrl: productVariants.imageUrl,
      option1: productVariants.option1,
      option2: productVariants.option2,
      option3: productVariants.option3,
      barCode: productVariants.barCode,
      position: productVariants.position,
    })
    .from(productVariants)
    .where(eq(productVariants.productId, productId));
  return Object.fromEntries(rows.map(({ id, ...variant }) => [`variant ${id}`, variant]));
}

/** Builds the cache-invalidation snapshot for a product from its current DB state. */
async function toSnapshot(productId: string): Promise<ProductCacheSnapshot | null> {
  const product = await db.query.products.findFirst({
    where: eq(products.id, productId),
    with: {
      productTranslations: { columns: { locale: true, slug: true } },
    },
  });
  if (!product) return null;

  return {
    id: product.id,
    sellerId: product.sellerId,
    storeId: product.storeId,
    categoryId: product.categoryId,
    brandId: product.brandId,
    slugs: product.productTranslations.map((t) => ({ locale: t.locale, slug: t.slug })),
    status: product.status,
    isFeatured: product.isFeatured ?? false,
    isTrending: product.isTrending ?? false,
    isSeasonal: product.isSeasonal ?? false,
    isMostSelling: product.isMostSelling ?? false,
    isPlatformChoice: product.isPlatformChoice ?? false,
    sponsored: product.sponsored ?? false,
    priceKey: JSON.stringify(product.price ?? null),
  };
}

export async function getProductById(productId: string) {
  try {
    await getAdminUser();

    const product = await db.query.products.findFirst({
      where: eq(products.id, productId),
      with: {
        brand: true,
        category: true,
        seller: true,
        productVariants: true,
        productTranslations: true,
        productQuestions: {
          with: {
            productAnswers: true,
          },
        },
        reviews: {
          with: {
            user: {
              columns: {
                fullName: true,
                email: true,
              },
            },
          },
          orderBy: [desc(reviews.createdAt)],
        },
      },
    });

    if (!product) {
      throw new Error("Product not found");
    }

    return { success: true, data: product };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching product:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function getProductSalesSummary(productId: string) {
  try {
    await getAdminUser();

    // Units of every order that counts as a sale; money of the EGP ones only (counted-order.server.ts).
    const recent = sql`o.created_at >= now() - interval '30 days'`;
    const [row] = await db.execute<Record<"units" | "revenue" | "month_units" | "month_revenue", string>>(sql`
      SELECT coalesce(sum(oi.quantity), 0)::text AS units,
        coalesce(sum(oi.total) FILTER (WHERE ${COUNTED_EGP_ORDER}), 0)::text AS revenue,
        coalesce(sum(oi.quantity) FILTER (WHERE ${recent}), 0)::text AS month_units,
        coalesce(sum(oi.total) FILTER (WHERE ${COUNTED_EGP_ORDER} AND ${recent}), 0)::text AS month_revenue
      FROM order_items oi JOIN orders o ON o.id = oi.order_id
      WHERE oi.product_id = ${productId} AND ${COUNTED_ORDER}
    `);

    return {
      success: true,
      data: {
        totalSales: Number(row?.units ?? 0),
        revenue: Number(row?.revenue ?? 0),
        lastMonthSales: Number(row?.month_units ?? 0),
        lastMonthRevenue: Number(row?.month_revenue ?? 0),
      },
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error fetching product sales summary:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
      data: {
        totalSales: 0,
        revenue: 0,
        lastMonthSales: 0,
        lastMonthRevenue: 0,
      },
    };
  }
}

/**
 * Clears stale denormalized ratings when products.average_rating exists but there are no reviews.
 * Runs when the product page loads and only recounts existing reviews, so it writes no audit row.
 */
export async function repairProductRatingIfStale(productId: string) {
  try {
    await validateAdminAccess("canManageProducts");

    const product = await db.query.products.findFirst({
      where: eq(products.id, productId),
      columns: { averageRating: true, reviewCount: true },
      with: { reviews: { columns: { id: true }, limit: 1 } },
    });

    if (!product) return { success: false, error: "Product not found" };

    const hasReviews = (product.reviews?.length ?? 0) > 0;
    const hasStaleRating =
      !hasReviews &&
      ((product.averageRating ?? 0) > 0 || (product.reviewCount ?? 0) > 0);

    if (hasStaleRating || hasReviews) {
      await syncProductRating(productId);
    }

    return { success: true };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Error repairing product rating:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function updateReviewStatus(
  reviewId: string,
  status: "pending" | "approved" | "rejected" | "flagged"
) {
  try {
    const admin = await validateAdminAccess("canManageProducts");

    const updatedReview = await db.transaction(async (tx) => {
      const [previous] = await tx
        .select({ status: reviews.status })
        .from(reviews)
        .where(eq(reviews.id, reviewId))
        .for("update");

      const [row] = await tx
        .update(reviews)
        .set({
          status,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(reviews.id, reviewId))
        .returning();

      const change = previous && row && changedFields(previous, row, ["status"]);
      if (change) {
        const [product] = row.productId
          ? await tx
              .select({ sellerId: products.sellerId, storeId: products.storeId })
              .from(products)
              .where(eq(products.id, row.productId))
          : [];
        await writeAdminAudit(tx, {
          actorId: admin.id,
          sellerId: product?.sellerId ?? row.sellerId,
          storeId: product?.storeId ?? null,
          targetType: "review",
          targetId: row.id,
          action: "set_review_status",
          ...change,
          reason: ADMIN_DEFAULT_REASON,
        });
      }
      return row;
    });

    if (!updatedReview) {
      return { success: false, error: "Review not found" };
    }

    if (updatedReview.productId) {
      await syncProductRating(updatedReview.productId);

      const before = await toSnapshot(updatedReview.productId);
      const after = await toSnapshot(updatedReview.productId);
      if (before && after) {
        await applyInvalidation(invalidateProduct(before, after), {
          from: "admin",
          mode: "action",
        });
      }
    }

    if (updatedReview.sellerId && updatedReview.reviewType === "store") {
      await syncSellerRating(updatedReview.sellerId);
    }

    return { success: true, data: updatedReview };
  } catch (error) {
    console.error("Error updating review status:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

type UpdateProductInput = {
  title?: string;
  slug?: string;
  description?: string;
  bulletPoints?: string[];
  brandId?: string;
  categoryId?: string;
  sku?: string;
  basePrice?: number;
  listPrice?: number;
  finalPrice?: number;
  quantity?: number;
  images?: string[];
  status?: "draft" | "pending" | "active" | "rejected";
  isPlatformChoice?: boolean;
  isMostSelling?: boolean;
  isFeatured?: boolean;
  isTrending?: boolean;
  isSeasonal?: boolean;
  sponsored?: boolean;
  freeDelivery?: boolean;
  condition?: typeof products.$inferInsert.condition;
  conditionDescription?: string;
  fulfillmentType?: typeof products.$inferInsert.fulfillmentType;
  handlingTime?: number;
  maxOrderQuantity?: number;
  taxClass?: string;
  dimensions?: Record<string, unknown>;
  metaTitle?: string;
  metaDescription?: string;
  variants?: Array<{
    id?: string;
    title: string;
    sku: string;
    price: number;
    stock?: number;
    imageUrl?: string;
    option1?: string;
    option2?: string;
    option3?: string;
    barCode?: string;
    position?: number;
  }>;
};

/**
 * The admin form edits only a variant's final price. Keep the stored price
 * object (list price, discount type) when the final price is unchanged, and
 * when it changes re-derive the discount against the existing list price.
 */
function mergeVariantPrice(existing: unknown, finalPrice: number) {
  const current =
    existing && typeof existing === "object" && !Array.isArray(existing)
      ? (existing as Record<string, unknown>)
      : null;
  if (current && Number(current.final) === finalPrice) return current;

  const list = Number(current?.list);
  if (!Number.isFinite(list) || list <= finalPrice) {
    return {
      base: finalPrice,
      list: finalPrice,
      final: finalPrice,
      discountType: null,
      discountValue: null,
    };
  }
  return {
    ...current,
    final: finalPrice,
    discountType: "amount",
    discountValue: list - finalPrice,
  };
}

const IN_TRASH = "This product is in the seller's trash. Only the seller can restore it.";

/** A trashed product (0123) is deleted later whatever its status, and shops only read the status. */
async function isInTrash(productId: string) {
  const row = await db.query.products.findFirst({ where: eq(products.id, productId), columns: { deletedAt: true } });
  return Boolean(row?.deletedAt);
}

export async function updateProduct(productId: string, data: UpdateProductInput) {
  try {
    const admin = await validateAdminAccess("canManageProducts");

    const before = await toSnapshot(productId);
    if (!before) {
      return { success: false, error: "Product not found" };
    }

    if (await isInTrash(productId)) return { success: false, error: IN_TRASH };

    const productUpdate: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
    };

    if (data.brandId !== undefined) productUpdate.brandId = data.brandId || null;
    if (data.categoryId !== undefined) productUpdate.categoryId = data.categoryId;
    // F-108e (0191): the Tallaby category must be of the product's type.
    if (data.categoryId) {
      const [kind, current] = await Promise.all([
        loadCategoryKind(data.categoryId),
        db.query.products.findFirst({ where: eq(products.id, productId), columns: { productType: true } }),
      ]);
      if (kind && !categoryMatchesProductType(kind, current?.productType)) {
        return { success: false, error: "That category is for the other product type (physical or digital). Pick another." };
      }
    }
    if (data.status !== undefined) productUpdate.status = data.status;
    if (data.isPlatformChoice !== undefined)
      productUpdate.isPlatformChoice = data.isPlatformChoice;
    if (data.isMostSelling !== undefined)
      productUpdate.isMostSelling = data.isMostSelling;
    if (data.isFeatured !== undefined) productUpdate.isFeatured = data.isFeatured;
    if (data.isTrending !== undefined) productUpdate.isTrending = data.isTrending;
    if (data.isSeasonal !== undefined) productUpdate.isSeasonal = data.isSeasonal;
    if (data.sponsored !== undefined) productUpdate.sponsored = data.sponsored;
    if (data.freeDelivery !== undefined)
      productUpdate.freeDelivery = data.freeDelivery;
    if (data.taxClass !== undefined) productUpdate.taxClass = data.taxClass;
    if (data.sku !== undefined) productUpdate.sku = data.sku || null;
    if (data.quantity !== undefined) productUpdate.quantity = String(data.quantity);
    if (data.images !== undefined) productUpdate.images = data.images;
    if (data.condition !== undefined) productUpdate.condition = data.condition;
    if (data.conditionDescription !== undefined)
      productUpdate.conditionDescription = data.conditionDescription || null;
    if (data.fulfillmentType !== undefined)
      productUpdate.fulfillmentType = data.fulfillmentType;
    if (data.handlingTime !== undefined)
      productUpdate.handlingTime = String(data.handlingTime);
    if (data.maxOrderQuantity !== undefined)
      productUpdate.maxOrderQuantity = data.maxOrderQuantity ?? null;
    if (data.dimensions !== undefined) productUpdate.dimensions = data.dimensions;

    if (
      data.basePrice !== undefined ||
      data.listPrice !== undefined ||
      data.finalPrice !== undefined
    ) {
      const currentProduct = await db.query.products.findFirst({
        where: eq(products.id, productId),
        columns: { price: true },
      });
      const currentPrice =
        (currentProduct?.price as {
          base?: number;
          list?: number;
          final?: number;
        } | null) || {};

      // Every stored price is quantised to a 5 EGP step (rounding up), the same
      // rule the seller dashboard and the storefront apply.
      productUpdate.price = {
        ...currentPrice,
        base: normalizePrice(
          data.basePrice ?? currentPrice.base ?? 0
        ),
        list: normalizeNullablePrice(
          data.listPrice ?? currentPrice.list ?? null
        ),
        final: normalizePrice(
          data.finalPrice ??
            data.basePrice ??
            currentPrice.final ??
            currentPrice.base ??
            0
        ),
      };
    }

    const translationUpdate: Record<string, unknown> = {};
    if (data.title !== undefined) translationUpdate.title = data.title;
    if (data.slug !== undefined) translationUpdate.slug = data.slug;
    if (data.description !== undefined)
      translationUpdate.description = data.description || null;
    if (data.bulletPoints !== undefined)
      translationUpdate.bulletPoints = data.bulletPoints ?? [];
    if (data.metaTitle !== undefined)
      translationUpdate.metaTitle = data.metaTitle || null;
    if (data.metaDescription !== undefined)
      translationUpdate.metaDescription = data.metaDescription || null;
    const hasTranslationChanges = Object.keys(translationUpdate).length > 0;

    const existed = await db.transaction(async (tx) => {
      // The changed fields of the product, its English text and its variants, for one audit row.
      const auditBefore: Record<string, unknown> = {};
      const auditAfter: Record<string, unknown> = {};
      const track = (change: ReturnType<typeof changedFields>) => {
        Object.assign(auditBefore, change?.before);
        Object.assign(auditAfter, change?.after);
      };

      if (Object.keys(productUpdate).length > 1) {
        const [previous] = await tx.select().from(products).where(eq(products.id, productId)).for("update");
        const [updated] = await tx
          .update(products)
          .set(productUpdate)
          .where(eq(products.id, productId))
          .returning();
        if (!previous || !updated) return false;
        const edited = Object.keys(productUpdate).filter((key) => key !== "updatedAt");
        track(changedFields(previous, updated, edited as (keyof typeof previous)[]));
      }

      if (hasTranslationChanges) {
        // Scoped to the product's own seller, never one sent by the form.
        if (data.slug !== undefined) {
          translationUpdate.slug = await resolveProductSlug(tx, {
            sellerId: before.sellerId,
            productId,
            desired: data.slug,
          });
        }
        const existingTranslation = await tx.query.productTranslations.findFirst({
          where: and(
            eq(productTranslations.productId, productId),
            eq(productTranslations.locale, "en")
          ),
        });

        track(
          changedFields<Record<string, unknown>>(
            existingTranslation ?? {},
            translationUpdate,
            Object.keys(translationUpdate)
          )
        );

        if (existingTranslation) {
          await tx
            .update(productTranslations)
            .set(translationUpdate)
            .where(eq(productTranslations.id, existingTranslation.id));
        } else {
          await tx.insert(productTranslations).values({
            productId,
            locale: "en",
            title: (data.title as string | undefined) ?? "Untitled",
            slug: (translationUpdate.slug as string | undefined) ?? null,
            description: data.description ?? null,
            bulletPoints: data.bulletPoints ?? [],
            metaTitle: data.metaTitle ?? null,
            metaDescription: data.metaDescription ?? null,
          });
        }
      }

      if (data.variants !== undefined) {
        // The admin form only edits a subset of variant fields, so existing
        // variants are updated in place (stable ids) and the columns this form
        // doesn't manage — images, localized, isDefault, discount expiry — are
        // left as the seller set them.
        const variantsBefore = await variantsForAudit(tx, productId);
        const existingPrices = new Map(
          (
            await tx
              .select({ id: productVariants.id, price: productVariants.price })
              .from(productVariants)
              .where(eq(productVariants.productId, productId))
          ).map((row) => [row.id, row.price])
        );

        await syncProductVariants(
          tx,
          productId,
          data.variants.map((variant, index) => {
            const finalPrice = normalizePrice(
              Number(variant.price ?? 0)
            );
            return {
              id: variant.id,
              title: variant.title,
              price: mergeVariantPrice(
                variant.id ? existingPrices.get(variant.id) : undefined,
                finalPrice
              ),
              stock: variant.stock ?? 0,
              sku: variant.sku,
              imageUrl: variant.imageUrl ?? null,
              option1: variant.option1 ?? null,
              option2: variant.option2 ?? null,
              option3: variant.option3 ?? null,
              barCode: variant.barCode ?? null,
              position: variant.position ?? index + 1,
            };
          })
        );

        const variantsAfter = await variantsForAudit(tx, productId);
        const variantKeys = Object.keys({ ...variantsBefore, ...variantsAfter });
        track(changedFields(variantsBefore, variantsAfter, variantKeys));
      }

      if (Object.keys(auditAfter).length > 0) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          ...productAuditScope(before),
          action: "update_product",
          before: auditBefore,
          after: auditAfter,
          reason: ADMIN_DEFAULT_REASON,
        });
      }

      return true;
    });

    if (!existed) {
      return { success: false, error: "Product not found" };
    }

    const after = await toSnapshot(productId);
    if (after?.categoryId && before.categoryId) {
      await syncCategoryProductCountForProductMutation({
        previousCategoryId: before.categoryId,
        nextCategoryId: after.categoryId,
        previousStatus: before.status,
        nextStatus: after.status,
      });
    }
    await applyInvalidation(invalidateProduct(before, after), {
      from: "admin",
      mode: "action",
    });

    const updatedProduct = await db.query.products.findFirst({
      where: eq(products.id, productId),
    });

    return {
      success: true,
      data: updatedProduct,
      slug: after?.slugs.find((row) => row.locale === "en")?.slug ?? null,
    };
  } catch (error) {
    console.error("Error updating product:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function updateProductStatus(
  productId: string,
  status: "draft" | "pending" | "active" | "rejected"
) {
  try {
    const admin = await validateAdminAccess("canManageProducts");

    const before = await toSnapshot(productId);
    if (!before) {
      return { success: false, error: "Product not found" };
    }

    if (await isInTrash(productId)) return { success: false, error: IN_TRASH };

    const updatedProduct = await db.transaction(async (tx) => {
      const [previous] = await tx
        .select({ status: products.status })
        .from(products)
        .where(eq(products.id, productId))
        .for("update");

      const [row] = await tx
        .update(products)
        .set({
          status,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(products.id, productId))
        .returning();

      const change = previous && row && changedFields(previous, row, ["status"]);
      if (change) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          ...productAuditScope(row),
          action: "set_store_product_status",
          ...change,
          reason: ADMIN_DEFAULT_REASON,
        });
      }
      return row;
    });

    if (!updatedProduct) {
      throw new Error("Product not found");
    }

    if (before.categoryId) {
      await syncCategoryProductCountForProductChange({
        categoryId: before.categoryId,
        previousStatus: before.status,
        nextStatus: status,
      });
    }

    const after = await toSnapshot(productId);
    await applyInvalidation(invalidateProduct(before, after), {
      from: "admin",
      mode: "action",
    });

    return { success: true, data: updatedProduct };
  } catch (error) {
    console.error("Error updating product status:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function updateProductDirectCheckout(
  productId: string,
  directCheckout: boolean
) {
  try {
    const admin = await validateAdminAccess("canManageProducts");

    const before = await toSnapshot(productId);
    if (!before) {
      return { success: false, error: "Product not found" };
    }

    await db.transaction(async (tx) => {
      const [previous] = await tx
        .select({ directCheckout: products.directCheckout })
        .from(products)
        .where(eq(products.id, productId))
        .for("update");

      const [row] = await tx
        .update(products)
        .set({ directCheckout, updatedAt: new Date().toISOString() })
        .where(eq(products.id, productId))
        .returning({
          id: products.id,
          sellerId: products.sellerId,
          storeId: products.storeId,
          directCheckout: products.directCheckout,
        });

      const change = previous && row && changedFields(previous, row, ["directCheckout"]);
      if (change) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          ...productAuditScope(row),
          action: "set_product_direct_checkout",
          ...change,
          reason: ADMIN_DEFAULT_REASON,
        });
      }
    });

    // Purges the storefront product page cache so the button flips immediately.
    const after = await toSnapshot(productId);
    await applyInvalidation(invalidateProduct(before, after), {
      from: "admin",
      mode: "action",
    });

    return { success: true };
  } catch (error) {
    console.error("Error updating product direct checkout:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

export async function approveAllPendingProducts() {
  try {
    const admin = await validateAdminAccess("canManageProducts");

    const pendingProducts = await db.query.products.findMany({
      where: eq(products.status, "pending"),
      with: {
        productTranslations: { columns: { locale: true, slug: true } },
      },
    });

    if (pendingProducts.length === 0) {
      return { success: true, data: { count: 0 } };
    }

    const beforeSnapshots: ProductCacheSnapshot[] = pendingProducts.map(
      (product) => ({
        id: product.id,
        sellerId: product.sellerId,
        storeId: product.storeId,
        categoryId: product.categoryId,
        brandId: product.brandId,
        slugs: product.productTranslations.map((t) => ({
          locale: t.locale,
          slug: t.slug,
        })),
        status: product.status,
        isFeatured: product.isFeatured ?? false,
        isTrending: product.isTrending ?? false,
        isSeasonal: product.isSeasonal ?? false,
        isMostSelling: product.isMostSelling ?? false,
        isPlatformChoice: product.isPlatformChoice ?? false,
        sponsored: product.sponsored ?? false,
        priceKey: JSON.stringify(product.price ?? null),
      })
    );

    const productIds = pendingProducts.map((product) => product.id);

    await db.transaction(async (tx) => {
      await tx
        .update(products)
        .set({
          status: "active",
          updatedAt: new Date().toISOString(),
        })
        .where(inArray(products.id, productIds));

      // One row per store, so each seller's Audit tab shows their own products.
      const byStore = new Map<string, typeof pendingProducts>();
      for (const product of pendingProducts) {
        const key = `${product.sellerId}:${product.storeId}`;
        byStore.set(key, [...(byStore.get(key) ?? []), product]);
      }
      for (const group of byStore.values()) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          sellerId: group[0]!.sellerId,
          storeId: group[0]!.storeId,
          action: "approve_products",
          before: { status: "pending" },
          after: { status: "active", products: group.length, productIds: group.map((product) => product.id) },
          reason: ADMIN_DEFAULT_REASON,
        });
      }
    });

    const categoryDeltas = new Map<string, number>();
    for (const snapshot of beforeSnapshots) {
      if (!snapshot.categoryId) continue;
      categoryDeltas.set(
        snapshot.categoryId,
        (categoryDeltas.get(snapshot.categoryId) ?? 0) + 1
      );
    }

    await Promise.all(
      [...categoryDeltas.entries()].map(([categoryId, delta]) =>
        adjustCategoryProductCount(categoryId, delta)
      )
    );

    const afterSnapshots = beforeSnapshots.map((snapshot) => ({
      ...snapshot,
      status: "active" as const,
    }));

    const invalidation = mergeInvalidations(
      ...beforeSnapshots.map((before, index) =>
        invalidateProduct(before, afterSnapshots[index] ?? null)
      )
    );
    await applyInvalidation(invalidation, { from: "admin", mode: "action" });

    return { success: true, data: { count: pendingProducts.length } };
  } catch (error) {
    console.error("Error approving all pending products:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}
