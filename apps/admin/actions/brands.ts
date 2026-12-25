"use server";

import { db } from "@workspace/db";
import { brands } from "@workspace/db";
import { eq } from "drizzle-orm";
import { ADMIN_DEFAULT_REASON, changedFields } from "@workspace/lib/admin";
import { writeAdminAudit } from "@workspace/lib/admin/server";
import { validateAdminAccess } from "@/lib/auth/admin-auth";
import { applyInvalidation, invalidateBrand } from "@workspace/cache";

/** Brands belong to Tallaby, not a seller: the audit row names the brand instead. */
const brandAuditTarget = (brandId: string) => ({ sellerId: null, targetType: "brand", targetId: brandId });

export async function createBrand(data: {
  name: string;
  nameAr?: string;
  slug: string;
  slugAr?: string;
  logoUrl?: string;
  description?: string;
  descriptionAr?: string;
  website?: string;
  isVerified?: boolean;
  isOfficial?: boolean;
  locale?: "en" | "ar";
}) {
  try {
    const admin = await validateAdminAccess("canManageProducts");

    // Check if brand with same slug already exists
    const existingBrand = await db.query.brands.findFirst({
      where: eq(brands.slug, data.slug),
    });

    if (existingBrand) {
      return {
        success: false,
        error: "Brand with this slug already exists",
      };
    }

    const newBrand = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(brands)
        .values({
          name: data.name,
          slug: data.slug,
          logoUrl: data.logoUrl || null,
          description: data.description || null,
          website: data.website || null,
          isVerified: data.isVerified || false,
          isOfficial: data.isOfficial || false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          // Note: locale, nameAr, slugAr, descriptionAr fields commented out until schema is updated
          // nameAr: data.nameAr || null,
          // slugAr: data.slugAr || null,
          // descriptionAr: data.descriptionAr || null,
          // locale: data.locale || 'en',
        })
        .returning();
      const row = rows[0]!;
      await writeAdminAudit(tx, {
        actorId: admin.id,
        ...brandAuditTarget(row.id),
        action: "create_brand",
        before: {},
        after: {
          name: row.name,
          slug: row.slug,
          website: row.website,
          isVerified: row.isVerified,
          isOfficial: row.isOfficial,
        },
        reason: ADMIN_DEFAULT_REASON,
      });
      return rows;
    });

    if (newBrand[0]) {
      await applyInvalidation(invalidateBrand(newBrand[0].id, newBrand[0].slug), {
        from: "admin",
        mode: "action",
      });
    }

    return { success: true, data: newBrand[0] };
  } catch (error) {
    console.error("Error creating brand:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create brand",
    };
  }
}

export async function updateBrand(
  brandId: string,
  data: {
    name?: string;
    nameAr?: string;
    slug?: string;
    slugAr?: string;
    logoUrl?: string;
    description?: string;
    descriptionAr?: string;
    website?: string;
    isVerified?: boolean;
    isOfficial?: boolean;
    locale?: "en" | "ar";
  }
) {
  try {
    const admin = await validateAdminAccess("canManageProducts");

    // Check if brand exists
    const existingBrand = await db.query.brands.findFirst({
      where: eq(brands.id, brandId),
    });

    if (!existingBrand) {
      return { success: false, error: "Brand not found" };
    }

    // If slug is being updated, check if new slug already exists
    if (data.slug && data.slug !== existingBrand.slug) {
      const slugExists = await db.query.brands.findFirst({
        where: eq(brands.slug, data.slug),
      });

      if (slugExists && slugExists.id !== brandId) {
        return {
          success: false,
          error: "Brand with this slug already exists",
        };
      }
    }

    // Filter out fields that don't exist in schema yet
    const { locale, nameAr, slugAr, descriptionAr, logoUrl, ...updateData } = data;

    const updatedBrand = await db.transaction(async (tx) => {
      const [previous] = await tx.select().from(brands).where(eq(brands.id, brandId)).for("update");
      const rows = await tx
        .update(brands)
        .set({
          ...updateData,
          ...(logoUrl !== undefined && { logoUrl: logoUrl || null }),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(brands.id, brandId))
        .returning();
      const change =
        previous &&
        rows[0] &&
        changedFields(previous, rows[0], [
          "name",
          "slug",
          "logoUrl",
          "description",
          "website",
          "isVerified",
          "isOfficial",
        ]);
      if (change) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          ...brandAuditTarget(brandId),
          action: "update_brand",
          ...change,
          reason: ADMIN_DEFAULT_REASON,
        });
      }
      return rows;
    });

    // Invalidate both the old and new slug in case it changed.
    await applyInvalidation(
      invalidateBrand(brandId, existingBrand.slug),
      { from: "admin", mode: "action" }
    );
    if (updatedBrand[0] && updatedBrand[0].slug !== existingBrand.slug) {
      await applyInvalidation(
        invalidateBrand(brandId, updatedBrand[0].slug),
        { from: "admin", mode: "action" }
      );
    }

    return { success: true, data: updatedBrand[0] };
  } catch (error) {
    console.error("Error updating brand:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update brand",
    };
  }
}

export async function updateBrandStatus(
  brandId: string,
  updates: {
    isVerified?: boolean;
    isOfficial?: boolean;
  }
) {
  try {
    const admin = await validateAdminAccess("canManageProducts");

    const updatedBrand = await db.transaction(async (tx) => {
      const [previous] = await tx
        .select({ isVerified: brands.isVerified, isOfficial: brands.isOfficial })
        .from(brands)
        .where(eq(brands.id, brandId))
        .for("update");
      const rows = await tx
        .update(brands)
        .set({
          isVerified: updates.isVerified,
          isOfficial: updates.isOfficial,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(brands.id, brandId))
        .returning();
      const change = previous && rows[0] && changedFields(previous, rows[0], ["isVerified", "isOfficial"]);
      if (change) {
        await writeAdminAudit(tx, {
          actorId: admin.id,
          ...brandAuditTarget(brandId),
          action: "set_brand_status",
          ...change,
          reason: ADMIN_DEFAULT_REASON,
        });
      }
      return rows;
    });

    if (!updatedBrand.length || !updatedBrand[0]) {
      return { success: false, error: "Brand not found" };
    }

    await applyInvalidation(invalidateBrand(updatedBrand[0].id, updatedBrand[0].slug), {
      from: "admin",
      mode: "action",
    });

    return { success: true, data: updatedBrand[0] };
  } catch (error) {
    console.error("Error updating brand status:", error);
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to update brand status",
    };
  }
}
