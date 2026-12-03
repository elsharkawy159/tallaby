import { cache } from "react";
import { getTranslations } from "next-intl/server";
import { BLOG_POSTS, type MarketingPost } from "./blog.data";

export const getMarketingPosts = cache(async (locale: string): Promise<MarketingPost[]> => {
  const t = await getTranslations({ locale, namespace: "blog" });
  return BLOG_POSTS.map((post) => ({
    ...post,
    title: t(`posts.${post.id}.title`),
    excerpt: t(`posts.${post.id}.excerpt`),
  }));
});

export const getMarketingPost = cache(async (locale: string, slug: string): Promise<MarketingPost | null> =>
  (await getMarketingPosts(locale)).find((post) => post.id === slug) ?? null,
);
