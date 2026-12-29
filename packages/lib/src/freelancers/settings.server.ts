import { and, db, eq, talentCategories, talentSettings as settingsTable } from "@workspace/db";
import { FREELANCER_MAX_SERVICES, sortTalentCategories, type TalentCategory } from "./freelancers.lib";
import { TALENT_MAX_BLOCKED_PER_DAY, TALENT_MAX_OPEN_JOBS, TALENT_MAX_PROPOSALS_PER_DAY } from "./jobs.lib";

/** What Admin manages for Tallaby Talent (ROADMAP.md F-189, 0227 and 0229): categories, limits and extra blocked words. Server-only. */

type Q = Pick<typeof db, "select">;

export type TalentSettings = { maxServices: number; maxProposalsPerDay: number; maxOpenJobs: number; /** Refused texts in 24 hours before sending pauses. */ maxBlockedPerDay: number; blockedWords: string[] };

export async function talentSettings(q: Q = db): Promise<TalentSettings> {
  const [row] = await q
    .select({
      maxServices: settingsTable.maxServices,
      maxProposalsPerDay: settingsTable.maxProposalsPerDay,
      maxOpenJobs: settingsTable.maxOpenJobs,
      maxBlockedPerDay: settingsTable.maxBlockedPerDay,
      blockedWords: settingsTable.blockedWords,
    })
    .from(settingsTable);
  return row ?? { maxServices: FREELANCER_MAX_SERVICES, maxProposalsPerDay: TALENT_MAX_PROPOSALS_PER_DAY, maxOpenJobs: TALENT_MAX_OPEN_JOBS, maxBlockedPerDay: TALENT_MAX_BLOCKED_PER_DAY, blockedWords: [] };
}

/** Every category, main ones in order with their own after them. Ones Admin switched off are included: old services may have them. */
export async function listTalentCategories(q: Q = db): Promise<TalentCategory[]> {
  const rows = await q
    .select({
      key: talentCategories.key,
      nameAr: talentCategories.nameAr,
      nameEn: talentCategories.nameEn,
      slug: talentCategories.slug,
      parentKey: talentCategories.parentKey,
      position: talentCategories.position,
      isActive: talentCategories.isActive,
    })
    .from(talentCategories);
  return sortTalentCategories(rows);
}

/** Whether a service may get this category now. */
export async function isUsableCategory(q: Q, key: string): Promise<boolean> {
  const rows = await q.select({ key: talentCategories.key }).from(talentCategories).where(and(eq(talentCategories.key, key), eq(talentCategories.isActive, true)));
  return rows.length > 0;
}
