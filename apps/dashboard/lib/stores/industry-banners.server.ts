import { and, db, eq, isNull, storePages, stores } from "@workspace/db";
import { saveStorePageDraft } from "@workspace/lib/store-sites/server";
import { pageContentSchema } from "@workspace/store-sections";
import { isNotHeroDesign, storeSectionRegistry } from "@workspace/store-sections/render";
import { pexelsConfigured, searchPexels } from "@/lib/stock-photos/pexels.server";
import { bannerQuery, checkedBanners, pickSearchedBanners, withIndustryBanners } from "./industry-banners.lib";

const ALLOWED = storeSectionRegistry.allowedSections();

export type BannerIndustry = {
  /** STORE_INDUSTRIES id, and the exact signup catalogue pick under it. */
  industryId: string | null;
  industryPick: string | null;
  /** The store category columns saved at signup. */
  category: { storeCategory: string | null; storeCategoryAr: string | null };
};

async function bannersFor({ industryId, industryPick, category }: BannerIndustry): Promise<string[]> {
  const checked = checkedBanners(industryPick, industryId);
  if (checked) return checked;
  const query = bannerQuery(category.storeCategory);
  if (!query || !pexelsConfigured()) return [];
  return pickSearchedBanners((await searchPexels(query, 1)).photos);
}

/**
 * Puts the industry's banners in a new store's home page draft (owner,
 * 2026-12-04; rules in `industry-banners.lib.ts`). Runs after signup answers,
 * for the store signup just created: `sellerId` is the session's user and
 * `storeId` comes from `ensureSellerAccount`. Only a store that was never
 * published, and the save is refused if the seller changed the page meanwhile.
 * They are ordinary draft photos, so a theme the seller applies later brings
 * its own. Never throws: without them the template's photos stay.
 */
export async function addIndustryBanners(sellerId: string, storeId: string, industry: BannerIndustry): Promise<void> {
  try {
    const urls = await bannersFor(industry);
    if (!urls.length) return;
    const [home] = await db
      .select({ id: storePages.id, content: storePages.draftContent, version: storePages.draftVersion, locale: stores.defaultLocale })
      .from(storePages)
      .innerJoin(stores, eq(stores.id, storePages.storeId))
      .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), eq(stores.siteStatus, "draft"), isNull(stores.deletedAt), eq(storePages.isHome, true)))
      .limit(1);
    const content = pageContentSchema.safeParse(home?.content);
    if (!home || !content.success) return;
    const { storeCategory, storeCategoryAr } = industry.category;
    const alt = { ar: storeCategoryAr ?? storeCategory ?? "", en: storeCategory ?? storeCategoryAr ?? "" };
    const sections = withIndustryBanners(content.data.sections, urls, alt, home.locale === "en" ? "en" : "ar", isNotHeroDesign);
    if (!sections) return;
    const saved = await saveStorePageDraft(sellerId, storeId, home.id, { ...content.data, sections }, home.version, { allowedSections: ALLOWED });
    if (!saved.success) console.error("[signup] industry banners not saved", saved.error);
  } catch (error) {
    console.error("[signup] industry banners failed", (error as Error)?.message);
  }
}
