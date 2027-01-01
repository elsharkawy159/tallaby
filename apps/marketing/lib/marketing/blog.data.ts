export const BLOG_CATEGORIES = ["all", "guides", "growth", "stories", "payments", "product"] as const;
export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export type BlogPost = {
  id: string;
  category: Exclude<BlogCategory, "all">;
  image: `/${string}`;
  date: string;
  updatedAt?: string;
  minutes: number;
  /** Optional www page the article links to in-line; its label lives at `posts.<id>.related`. */
  related?: `/${string}`;
  /** "ranking" draws the "best X" list (`platforms-article.lib.ts`) instead of plain sections. */
  layout?: "ranking";
};

/** Published articles, newest first. Bilingual copy lives in messages/marketing/blog.*.json. */
export const BLOG_POSTS: readonly BlogPost[] = [
  { id: "best-ecommerce-platforms-egypt", category: "guides", image: "/blog/best-ecommerce-platforms-egypt.webp", date: "2027-01-01", minutes: 5, layout: "ranking" },
  { id: "reduce-refused-deliveries", category: "payments", image: "/blog/reduce-refused-deliveries.webp", date: "2026-12-03", updatedAt: "2026-12-10", minutes: 3, related: "/solutions/cash-on-delivery-store" },
  { id: "free-shipping-threshold", category: "growth", image: "/blog/free-shipping-threshold.webp", date: "2026-12-03", minutes: 2 },
  { id: "write-product-descriptions", category: "product", image: "/blog/write-product-descriptions.webp", date: "2026-12-03", minutes: 2 },
  { id: "dms-to-store", category: "guides", image: "/blog/dms-to-store.webp", date: "2026-12-03", minutes: 4 },
  { id: "first-order-checklist", category: "guides", image: "/blog/first-order-checklist.webp", date: "2026-12-03", minutes: 4 },
  { id: "shipping-and-returns-costs", category: "guides", image: "/blog/shipping-and-returns-costs.webp", date: "2026-12-03", minutes: 4 },
  { id: "phone-photos", category: "guides", image: "/blog/phone-photos.webp", date: "2026-12-03", minutes: 3 },
  { id: "cod-vs-online", category: "payments", image: "/blog/cod-vs-online.webp", date: "2026-12-03", minutes: 3 },
  { id: "seo-basics", category: "growth", image: "/blog/seo-basics.webp", date: "2026-12-03", minutes: 3 },
  { id: "pricing-products", category: "guides", image: "/blog/pricing-products.webp", date: "2026-10-12", updatedAt: "2026-12-03", minutes: 5 },
];

export type MarketingPost = BlogPost & {
  title: string;
  excerpt: string;
};
