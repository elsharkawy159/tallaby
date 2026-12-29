import { cache } from "react";
import { connection } from "next/server";
import { logServerError } from "@workspace/db/log";
import { countFreelancerServices, listFreelancerServices, listPublicFreelancers } from "@workspace/lib/freelancers/server";
import { categoryTotals, isMarketplaceOpen } from "@/lib/public/public.lib";
import { getCategories } from "@/lib/talent.server";

const SERVICES = 6;
const PEOPLE = 3;

/** What the home page shows, or null while there are too few services, or when the read fails: the address must always open. */
export const readHome = cache(async () => {
  await connection();
  try {
    const counts = await countFreelancerServices("");
    if (!isMarketplaceOpen(counts)) return null;
    const top = { q: "", category: null, sort: "top", page: 1 } as const;
    const [categories, services, people] = await Promise.all([getCategories(), listFreelancerServices(top), listPublicFreelancers(top)]);
    const totals = categoryTotals(categories, counts);
    return {
      categories: categories.filter(({ key, parentKey }) => parentKey === null && totals[key]).map((category) => ({ ...category, services: totals[category.key] ?? 0 })),
      names: categories,
      services: services.cards.slice(0, SERVICES),
      people: people.cards.slice(0, PEOPLE),
    };
  } catch (error) {
    logServerError("freelancers", "home failed", {}, error);
    return null;
  }
});

export type HomeData = NonNullable<Awaited<ReturnType<typeof readHome>>>;
