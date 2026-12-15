import { and, asc, db, eq, inArray, isNull, storeForms, stores } from "@workspace/db";
import { getFormTemplate } from "@workspace/lib/store-forms";
import { getTranslations } from "next-intl/server";

/**
 * Reads of the Liquid library build (ROADMAP F-146b). The store must already
 * be checked against the session seller; every read is scoped to it again.
 * Never cached.
 */

/** The store's default language and industry, as the store row has them. */
export async function loadLibraryStore(sellerId: string, storeId: string) {
  const [row] = await db
    .select({ defaultLocale: stores.defaultLocale, storeCategory: stores.storeCategory, storeCategoryAr: stores.storeCategoryAr })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(1);
  return row ?? null;
}

/** A ready-made form's name in both languages (Website › Forms templates), as the store gets it. */
async function formNames(kind: string): Promise<string[]> {
  const template = getFormTemplate(kind);
  if (!template) return [];
  const names = await Promise.all(
    (["ar", "en"] as const).map(async (locale) => (await getTranslations({ locale, namespace: `storeForms.templates.${template.id}` }))("name" as never)),
  );
  return names.filter((name): name is string => typeof name === "string" && name !== "");
}

/**
 * The store's active form of each kind, found by the ready-made form's name
 * (in Arabic or English, the oldest first), as `ensureTemplateForms` finds
 * one. A kind the store has no form of is left out; nothing is created.
 */
export async function findStoreFormIds(storeId: string, kinds: readonly string[]): Promise<Record<string, string>> {
  const ids: Record<string, string> = {};
  for (const kind of kinds) {
    const names = await formNames(kind);
    if (!names.length) continue;
    const [form] = await db
      .select({ id: storeForms.id })
      .from(storeForms)
      .where(and(eq(storeForms.storeId, storeId), eq(storeForms.status, "active"), inArray(storeForms.name, names)))
      .orderBy(asc(storeForms.createdAt))
      .limit(1);
    if (form) ids[kind] = form.id;
  }
  return ids;
}
