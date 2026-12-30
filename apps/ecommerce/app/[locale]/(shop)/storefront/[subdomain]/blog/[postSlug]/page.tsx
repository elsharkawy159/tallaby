import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { storeLocalePrefix, storeUrl } from "@workspace/lib/storefront";
import { Link } from "@/i18n/navigation";
import { cmsImageUrl, toContentSummary } from "@/lib/store-cms/cms.lib";
import { getCachedBlogCategories, getCachedBlogPage, getCachedCmsItem } from "@/lib/store-cms/cms.server";
import { resolveStorefront } from "@/lib/storefront.server";
import { storePageMetadata } from "@/lib/store-seo/store-seo.lib";
import { withSeoLanguages } from "@/lib/storefront-languages.server";
import { isSubdomainOfflineForRequest, STORE_OFFLINE_METADATA } from "@/lib/store-site/offline.server";
import { ArticleBody, ContentImage, JsonLd, PostCard, PostMeta } from "../../_components/store-content";
import { StoreTemplatePage } from "../../_components/store-site";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import s from "../../storefront.module.css";

type BlogPostProps = {
  params: Promise<{ locale: string; subdomain: string; postSlug: string }>;
};

/**
 * One blog post, /blog/{slug} on a store host (PLAN.md §8.9, P4-16). Only a
 * published, due post of the host's store resolves; drafts, scheduled posts
 * and other stores' slugs are a 404.
 */
async function loadPost(subdomain: string, postSlug: string) {
  const store = await resolveStorefront(subdomain);
  const item = await getCachedCmsItem(store.id, store.storeId, "blog", postSlug);
  if (!item) notFound();
  return { store, item, post: toContentSummary(item) };
}

/** The post's address in `locale`; the store's default language has no prefix. */
function postUrl(base: string, locale: string, slug: string, storeDefaultLocale: string) {
  return `${base}${storeLocalePrefix(locale, storeDefaultLocale)}/blog/${slug}`;
}

export async function generateMetadata({ params }: BlogPostProps): Promise<Metadata> {
  const { locale, subdomain, postSlug } = await params;
  if (await isSubdomainOfflineForRequest(subdomain)) return STORE_OFFLINE_METADATA;
  const { store, item, post } = await loadPost(subdomain, postSlug);
  return storePageMetadata(await withSeoLanguages(store), locale, {
    paths: `/blog/${item.slug}`,
    title: item.seo.title || post.title,
    description: item.seo.description || post.excerpt,
    image: cmsImageUrl(item.seo.ogImage || post.image),
    article: {
      publishedTime: item.publishedAt,
      modifiedTime: item.updatedAt,
      authors: post.authorName ? [post.authorName] : undefined,
      tags: post.tags,
    },
    noindex: item.seo.noindex,
  });
}

export default async function StoreBlogPostPage({ params }: BlogPostProps) {
  const { locale, subdomain, postSlug } = await params;
  // Website offline: the layout shows the offline page instead.
  if (await isSubdomainOfflineForRequest(subdomain)) return null;
  const { store, item, post } = await loadPost(subdomain, postSlug);
  const [t, recent, categories] = await Promise.all([
    getTranslations({ locale, namespace: "storefrontBlog" }),
    getCachedBlogPage(store.id, store.storeId, 1, null, null),
    getCachedBlogCategories(store.id, store.storeId),
  ]);
  const category = categories.find((c) => c.id === item.data.categoryId) ?? null;
  const base = storeUrl(store.subdomain, store.customDomain);
  const url = postUrl(base, locale, item.slug, store.defaultLocale);
  const image = cmsImageUrl(item.seo.ogImage || post.image);
  const minutesLabel = (n: number) => t("minutesRead", { n });
  const more = recent.items
    .filter((other) => other.id !== item.id)
    .slice(0, 3)
    .map((other) => toContentSummary(other));

  const articleLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title.slice(0, 110),
    description: item.seo.description || post.excerpt || undefined,
    image: image ? [image] : undefined,
    datePublished: item.publishedAt,
    dateModified: item.updatedAt,
    inLanguage: locale,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    keywords: post.tags?.length ? post.tags.join(", ") : undefined,
    author: post.authorName ? { "@type": "Person", name: post.authorName } : { "@type": "Organization", name: store.displayName, url: base },
    publisher: {
      "@type": "Organization",
      name: store.displayName,
      url: base,
      ...(cmsImageUrl(store.logoUrl) && { logo: { "@type": "ImageObject", url: cmsImageUrl(store.logoUrl) } }),
    },
  };

  const { site } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
  const themed = await StoreTemplatePage({
    store,
    site,
    locale,
    kind: "article",
    path: `/blog/${item.slug}`,
    part: <ArticleBody html={item.data.body as string | undefined} />,
    info: {
      title: post.title,
      description: post.excerpt,
      image: post.image,
      publishedAt: item.publishedAt,
      author: post.authorName,
      tags: post.tags,
      href: post.href,
      category: category && { name: category.name, href: `/blog?category=${category.id}` },
      readingMinutes: post.readingMinutes,
    },
  });
  if (themed) {
    return (
      <article>
        <JsonLd data={articleLd} />
        {themed}
      </article>
    );
  }

  return (
    <article className={`${s.wrap} py-10 md:py-14`}>
      <JsonLd data={articleLd} />
      <div className="mx-auto max-w-3xl">
        <Link href="/blog" className="text-sm font-semibold text-(--sf-brand)">
          {t("backToBlog")}
        </Link>
        <header className="mt-4 space-y-3">
          {category && (
            <Link href={`/blog?category=${category.id}`} className="inline-block text-sm font-semibold text-(--sf-brand)">
              {category.name}
            </Link>
          )}
          <PostMeta post={post} locale={locale} minutesLabel={minutesLabel} />
          <h1 className="text-balance text-3xl font-bold leading-tight md:text-4xl">{post.title}</h1>
          {post.excerpt && <p className="text-pretty text-lg leading-relaxed text-(--sf-muted)">{post.excerpt}</p>}
          {post.authorName && <p className="text-sm text-(--sf-muted)">{t("by", { author: post.authorName })}</p>}
        </header>
        {post.image && (
          <div className="mt-8 aspect-[16/9] overflow-hidden rounded-(--sf-radius,12px) bg-(--sf-shelf)">
            <ContentImage src={post.image} alt={post.title} className="size-full" eager sizes="(min-width: 768px) 768px, 100vw" />
          </div>
        )}
        <ArticleBody html={item.data.body as string | undefined} className="mt-8" />
        {post.tags && post.tags.length > 0 && (
          <nav aria-label={t("tags")} className="mt-10 flex flex-wrap gap-2 border-t border-(--sf-line) pt-6">
            {post.tags.map((tag) => (
              <Link key={tag} href={`/blog?tag=${encodeURIComponent(tag)}`} className="rounded-full border border-(--sf-line) px-3 py-1 text-sm">
                {tag}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {more.length > 0 && (
        <section className="mt-14 border-t border-(--sf-line) pt-10">
          <h2 className="mb-6 text-2xl font-bold">{t("morePosts")}</h2>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((other) => (
              <li key={other.id}>
                <PostCard post={other} locale={locale} minutesLabel={minutesLabel} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
