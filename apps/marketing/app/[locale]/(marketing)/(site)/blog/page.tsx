import type { Metadata } from "next";
import Image from "next/image";
import { Mail, Sparkles } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BlogIndex } from "@/components/marketing/blog/blog-index.client";
import { NewsletterForm } from "@/components/marketing/blog/newsletter-form.client";
import { PostMeta } from "@/components/marketing/blog/post-meta";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { ForwardArrow } from "@/components/marketing/site/direction-icons";
import { Container, Eyebrow, Section } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { richTags } from "@/components/marketing/site/rich-text";
import { getMarketingPosts } from "@/lib/marketing/blog.server";
import { pageMetadata } from "@/lib/marketing/metadata.lib";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, page: "blog", path: "/blog" });
}

export default async function BlogPage() {
  const t = await getTranslations("blog");
  const tc = await getTranslations("changelog");
  const locale = await getLocale();
  const posts = await getMarketingPosts(locale);
  const featured = posts[0];

  return (
    <>
      <section className="pt-11 pb-6 sm:pt-16">
        <Container>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
            <div>
              <Eyebrow>{t("index.eyebrow")}</Eyebrow>
              <h1 className="text-[clamp(40px,6vw,80px)] leading-[1.25] font-bold text-balance text-ink-900 en:leading-[1.1] en:tracking-[-0.02em] [&_em]:text-amber-700 [&_em]:not-italic">
                {t.rich("index.title", richTags)}
              </h1>
              <p className="mt-2.5 max-w-[600px] text-[clamp(16px,2vw,19px)] text-pretty text-[#56696e] dark:text-ink-500">{t("index.lead")}</p>
              <Link href="/changelog" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-brand hover:text-ink-900">
                <Sparkles className="size-4" aria-hidden />
                {tc("blogLink")}
              </Link>
            </div>
            <CtaButton asChild tone="outline">
              <a href="#news">
                <Mail />
                {t("index.byEmail")}
              </a>
            </CtaButton>
          </div>

          {featured ? (
            <Link
              href={`/blog/${featured.id}`}
              className="grid overflow-hidden rounded-card-lg border border-line bg-surface text-body shadow-[0_20px_50px_rgba(13,55,67,0.08)] transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:text-body hover:no-underline hover:shadow-[0_28px_60px_rgba(13,55,67,0.12)] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
            >
              <div className="relative min-h-60 lg:min-h-[380px]">
                <Image src={featured.image} alt="" fill priority sizes="(min-width: 1024px) 700px, 100vw" className="object-cover" />
                <span className="absolute start-[18px] top-[18px] rounded-full bg-amber-600 px-3 py-[5px] text-xs font-bold text-teal-900">
                  {t("index.featured")}
                </span>
              </div>
              <div className="flex flex-col justify-center gap-3.5 p-[26px] lg:p-11">
                <PostMeta post={featured} locale={locale} />
                <h2 className="text-[clamp(24px,2.8vw,36px)] leading-[1.35] font-bold text-ink-900 en:leading-[1.15] en:tracking-[-0.02em]">
                  {featured.title}
                </h2>
                <p className="text-base text-slate-ink">{featured.excerpt}</p>
                <span className="mt-2 flex items-center gap-1.5 font-bold text-ink-brand">
                  {t("index.read")}
                  <ForwardArrow />
                </span>
              </div>
            </Link>
          ) : null}
        </Container>
      </section>

      {posts.length > 1 ? (
        <Section>
          <Container>
            <BlogIndex posts={posts.slice(1)} />
          </Container>
        </Section>
      ) : (
        <div className="h-24" />
      )}

      <section id="news" className="scroll-mt-20 pb-20">
        <Container>
          <Reveal className="relative grid items-center gap-10 overflow-hidden rounded-[28px] bg-teal-900 p-[26px] text-white md:p-14 min-[861px]:rounded-band lg:grid-cols-2">
            <div aria-hidden className="absolute -top-40 size-[360px] rounded-full border-[56px] border-amber-600/10 ltr:-right-[120px] rtl:-left-[120px]" />
            <div className="relative">
              <h2 className="text-[clamp(26px,3vw,38px)] leading-[1.35] font-bold">{t("index.newsTitle")}</h2>
              <p className="mt-2.5 text-ink-on-dark">{t("index.newsBody")}</p>
            </div>
            <NewsletterForm />
          </Reveal>
        </Container>
      </section>
    </>
  );
}
