import { cache } from "react";
import { getLocale } from "next-intl/server";
import { talentCategoryName, type FreelancerCategory } from "@workspace/lib/freelancers";
import { listTalentCategories, talentSettings } from "@workspace/lib/freelancers/server";

/** What Admin manages, read once per request. */
export const getCategories = cache(() => listTalentCategories());
export const getSettings = cache(() => talentSettings());

/** What a service can be put in: the ones that are on, and the one it already has. */
export async function categoryOptions(current: FreelancerCategory | null): Promise<{ key: FreelancerCategory; name: string }[]> {
  const [categories, locale] = await Promise.all([getCategories(), getLocale()]);
  return categories
    .filter((category) => category.isActive || category.key === current)
    .map((category) => {
      const parent = categories.find((one) => one.key === category.parentKey);
      const name = talentCategoryName(category, locale);
      return { key: category.key, name: parent ? `${talentCategoryName(parent, locale)} › ${name}` : name };
    });
}
