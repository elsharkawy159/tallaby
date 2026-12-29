import { db, eq, sql, talentCategories, talentSettings as settingsTable } from "@workspace/db";
import { z } from "zod";
import type { TalentCategory } from "../freelancers/freelancers.lib";
import type { Tx } from "../freelancers/lock.server";
import { listTalentCategories, talentSettings } from "../freelancers/settings.server";
import { ADMIN_DEFAULT_REASON, changedFields } from "./admin.lib";
import { AdminActorError, assertAdminActor, writeAdminAudit } from "./guard.server";

/**
 * Admin › Freelancers › Categories and Settings (ROADMAP.md F-189b, 0227).
 * Every write checks the admin again inside its transaction and adds one audit
 * row there. A category's key and address never change: services and shared
 * links hold them. Nothing is deleted, only switched off.
 */

export const TALENT_MAX_SERVICES_LIMIT = 20;
export const TALENT_BLOCKED_WORDS_MAX = 300;

export type TalentAdminError = "not_admin" | "not_found" | "invalid_input" | "exists" | "bad_parent";
export type TalentAdminResult = { success: true; changed: boolean } | { success: false; error: TalentAdminError };
const fail = (error: TalentAdminError): TalentAdminResult => ({ success: false, error });

const name = z
  .string()
  .transform((value) => value.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(2).max(60));
const categorySchema = z.object({
  nameAr: name,
  nameEn: name,
  /** Empty for a main category. */
  parentKey: z.string().transform((value) => value || null),
  position: z.number().int().min(0).max(999),
  isActive: z.boolean(),
});
export type TalentCategoryInput = z.input<typeof categorySchema>;

/** One change at a time, so two saves can't build a category three levels deep. */
async function change(adminId: string, work: (tx: Tx) => Promise<TalentAdminResult>): Promise<TalentAdminResult> {
  try {
    return await db.transaction(async (tx) => {
      await assertAdminActor(tx, adminId);
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended('talent-admin', 0))`);
      return work(tx);
    });
  } catch (error) {
    if (error instanceof AdminActorError) return fail("not_admin");
    throw error;
  }
}

const FIELDS = ["nameAr", "nameEn", "parentKey", "position", "isActive"] as const;

/** Creates a category (`key` null) or changes one. The key and address come from the first English name. */
export async function saveTalentCategory(adminId: string, key: string | null, input: unknown): Promise<TalentAdminResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  const category = parsed.data;
  return change(adminId, async (tx) => {
    const all = await listTalentCategories(tx);
    const before = key === null ? null : all.find((one) => one.key === key);
    if (before === undefined) return fail("not_found");
    if (category.parentKey !== null) {
      const parent = all.find((one) => one.key === category.parentKey);
      const isParent = before && all.some((one) => one.parentKey === before.key);
      if (!parent || parent.parentKey !== null || parent.key === key || isParent) return fail("bad_parent");
    }
    const audit = (action: "create_talent_category" | "update_talent_category", targetId: string, from: Record<string, unknown>, to: Record<string, unknown>) =>
      writeAdminAudit(tx, { actorId: adminId, sellerId: null, targetType: "talent_category", targetId, action, before: from, after: to, reason: ADMIN_DEFAULT_REASON });

    if (before) {
      const changed = changedFields<TalentCategory>(before, category, FIELDS);
      if (!changed) return { success: true, changed: false };
      await tx
        .update(talentCategories)
        .set({ ...category, updatedAt: new Date().toISOString() })
        .where(eq(talentCategories.key, before.key));
      await audit("update_talent_category", before.key, changed.before, changed.after);
      return { success: true, changed: true };
    }
    const slug = category.nameEn.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
    const newKey = slug.replace(/[^a-z]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
    if (newKey.length < 2) return fail("invalid_input");
    if (all.some((one) => one.key === newKey || one.slug === slug)) return fail("exists");
    await tx.insert(talentCategories).values({ key: newKey, slug, ...category });
    await audit("create_talent_category", newKey, {}, { ...category, slug });
    return { success: true, changed: true };
  });
}

const settingsSchema = z.object({
  maxServices: z.number().int().min(1).max(TALENT_MAX_SERVICES_LIMIT),
  /** The same bounds as the 0229 CHECK constraints. */
  maxProposalsPerDay: z.number().int().min(1).max(100),
  maxOpenJobs: z.number().int().min(1).max(50),
  maxBlockedPerDay: z.number().int().min(2).max(50),
  /** One word or phrase per line. */
  blockedWords: z
    .string()
    .max(20_000)
    .transform((text) => [...new Set(text.split(/[\n,،]/).map((word) => word.replace(/\s+/g, " ").trim()).filter(Boolean))])
    .pipe(z.array(z.string().min(2).max(60)).max(TALENT_BLOCKED_WORDS_MAX)),
});
export type TalentSettingsInput = z.input<typeof settingsSchema>;

/** A lower limit removes nothing: freelancers above it just can't add more. */
export async function saveTalentSettings(adminId: string, input: unknown): Promise<TalentAdminResult> {
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return fail("invalid_input");
  return change(adminId, async (tx) => {
    const before = await talentSettings(tx);
    const changed = changedFields(before, parsed.data, ["maxServices", "maxProposalsPerDay", "maxOpenJobs", "maxBlockedPerDay", "blockedWords"]);
    if (!changed) return { success: true, changed: false };
    await tx
      .insert(settingsTable)
      .values({ id: true, ...parsed.data })
      .onConflictDoUpdate({ target: settingsTable.id, set: { ...parsed.data, updatedAt: new Date().toISOString() } });
    await writeAdminAudit(tx, {
      actorId: adminId,
      sellerId: null,
      targetType: "talent_settings",
      targetId: "settings",
      action: "update_talent_settings",
      before: changed.before,
      after: changed.after,
      reason: ADMIN_DEFAULT_REASON,
    });
    return { success: true, changed: true };
  });
}
