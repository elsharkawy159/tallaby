import { Banknote, CreditCard, Languages, Truck, Wallet } from "lucide-react";
import { type Competitor, factsCheckedOn } from "./compare.lib";
import type { RankingArticle, RankingItem } from "./ranking.lib";

/**
 * The platforms in /blog/best-ecommerce-platforms-egypt after Tallaby, in page
 * order: the ones focused on Egypt, then regional and global. Salla (Saudi
 * papers only), YouCan and Squarespace are left to /compare.
 */
export const LISTED_PLATFORMS = ["easyorders", "wuilt", "vondera", "expandcart", "zid", "shopify", "woocommerce", "wix"] as const;

const CRITERIA_ICONS = [Wallet, Banknote, CreditCard, Truck, Languages] as const;

type PlatformCopy = { name?: string; bestFor: string; description: string; pros: string[]; cons: string[] };

/** `blog.posts.best-ecommerce-platforms-egypt` in messages/marketing/blog.*.json. */
export type PlatformsCopy = Pick<RankingArticle, "title" | "intro" | "method" | "listTitle" | "chooseLead" | "checklist" | "faq"> & {
  excerpt: string;
  criteria: { title: string; body: string }[];
  compare: { text: string; label: string };
  calculator: { text: string; label: string };
  platforms: Record<string, PlatformCopy>;
};

/**
 * The article from its copy. A platform appears only while it is in
 * `competitors` (the alternatives pages that may be linked), so one whose facts
 * went stale leaves the list by itself. Names and prices come from the compare pages.
 */
export function platformsArticle(input: {
  copy: PlatformsCopy;
  competitors: readonly Competitor[];
  tallabyPrice: string;
  nameOf: (id: string) => string;
  priceOf: (id: string) => string;
  formatDate: (iso: string) => string;
  post: Pick<RankingArticle, "slug" | "author" | "publishedAt" | "updatedAt" | "readMinutes" | "cover" | "related">;
}): RankingArticle {
  const { copy, competitors } = input;
  const listed = LISTED_PLATFORMS.flatMap((id) => competitors.find((competitor) => competitor.id === id) ?? []);
  const checkedOn = listed.map(factsCheckedOn).sort()[0] ?? input.post.updatedAt;
  const { name: ours = "Tallaby", ...tallaby } = copy.platforms.tallaby!;
  const items: RankingItem[] = [
    { id: "tallaby", name: ours, pick: true, price: input.tallabyPrice, ...tallaby },
    ...listed.map(({ id }) => ({ id, name: input.nameOf(id), price: input.priceOf(id), compareHref: `/alternatives/${id}`, ...copy.platforms[id]! })),
  ];
  return {
    ...input.post,
    title: copy.title,
    description: copy.excerpt,
    intro: copy.intro,
    method: copy.method.replace("{date}", input.formatDate(checkedOn)),
    criteria: copy.criteria.map((item, i) => ({ ...item, icon: CRITERIA_ICONS[i % CRITERIA_ICONS.length]! })),
    listTitle: copy.listTitle,
    items,
    listLink: { ...copy.compare, href: "/compare" },
    chooseLead: copy.chooseLead,
    checklist: copy.checklist,
    chooseLink: { ...copy.calculator, href: "/tools/store-cost-calculator" },
    faq: copy.faq,
  };
}
