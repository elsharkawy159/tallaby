import { cache } from "react";
import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { freelancerImageUrl, freelancerPrice, serviceSlug, talentCategoryName, talentCategoryNames } from "@workspace/lib/freelancers";
import { getPublicService, type PublicService } from "@workspace/lib/freelancers/server";
import { ContactBox, Crumbs, DETAIL_HEADING, JsonLd, Pictures, Prose } from "@/components/public/detail-parts";
import { ServiceGrid } from "@/components/public/list-parts";
import { SaveButton } from "@/components/public/save-button.client";
import { Rating } from "@/components/service-card";
import { Stars } from "@/components/stars";
import { Card } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/routing";
import { formatDate } from "@/lib/i18n/format.lib";
import { excerpt, pageLanguages, publicMetadata } from "@/lib/public/public.lib";
import { getSavedIds } from "@/lib/saved.server";
import { getCategories } from "@/lib/talent.server";

/** Waits for the service, so a missing one is a real 404. */
export const instant = false;

type Props = { params: Promise<{ slug: string }> };

const readService = cache(getPublicService);
const pathOf = (service: PublicService) => `/services/${serviceSlug(service.title, service.shortId)}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [service, t, locale] = await Promise.all([params.then(({ slug }) => readService(slug)), getTranslations("public.service"), getLocale()]);
  if (!service) notFound();
  return publicMetadata({
    path: pathOf(service),
    locale: resolveLocale(locale),
    title: t("metaTitle", { title: service.title, name: service.freelancer.name }),
    description: excerpt(service.description),
    index: true,
    image: service.coverPath,
  });
}

export default async function ServicePage({ params }: Props) {
  const [service, t, tServices, locale, categories, saved] = await Promise.all([params.then(({ slug }) => readService(slug)), getTranslations("public"), getTranslations("services"), getLocale(), getCategories(), getSavedIds()]);
  if (!service) notFound();
  const { freelancer } = service;
  const category = categories.find(({ key }) => key === service.category);
  const price = service.priceFrom ? tServices("from", { price: freelancerPrice(service.priceFrom, service.currency, locale) }) : t("askPrice");
  const facts = [
    service.deliveryDays !== null && { label: t("service.delivery"), value: t("service.days", { days: service.deliveryDays }) },
    service.revisions !== null && { label: t("service.revisions"), value: t("service.revisionsCount", { count: service.revisions }) },
  ].filter((fact) => fact !== false);
  const crumbs = [{ href: "/services", name: t("nav.services") }, ...(category ? [{ href: `/categories/${category.slug}`, name: talentCategoryName(category, locale) }] : [])];
  const url = pageLanguages(pathOf(service))[resolveLocale(locale)];

  return (
    <>
      <JsonLd
        data={{
          "@type": "Service",
          name: service.title,
          description: excerpt(service.description, 500),
          url,
          ...(category ? { serviceType: talentCategoryName(category, locale) } : {}),
          ...(service.coverPath ? { image: freelancerImageUrl(service.coverPath) } : {}),
          provider: { "@type": "Person", name: freelancer.name, url: pageLanguages(`/freelancers/${freelancer.username}`)[resolveLocale(locale)] },
          ...(service.priceFrom ? { offers: { "@type": "AggregateOffer", lowPrice: service.priceFrom, priceCurrency: service.currency } } : {}),
          ...(service.ratingAverage !== null ? { aggregateRating: { "@type": "AggregateRating", ratingValue: service.ratingAverage, reviewCount: service.ratingCount } } : {}),
        }}
      />
      <JsonLd data={{ "@type": "BreadcrumbList", itemListElement: crumbs.map(({ href, name }, index) => ({ "@type": "ListItem", position: index + 1, name, item: pageLanguages(href)[resolveLocale(locale)] })) }} />

      <header>
        <Crumbs label={t("crumbs")} items={crumbs} />
        <h1 className="max-w-[820px] text-[clamp(24px,3vw,34px)] leading-[1.4] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
          <bdi>{service.title}</bdi>
        </h1>
        <div className="mt-2">
          <Rating count={service.ratingCount} sum={(service.ratingAverage ?? 0) * service.ratingCount} />
        </div>
      </header>

      {/* On a phone: pictures, then price and contact, then the text. */}
      <div className="grid grid-cols-[minmax(0,1fr)_330px] items-start gap-x-8 gap-y-7 max-[960px]:grid-cols-1">
        <Pictures paths={[service.coverPath, ...service.galleryPaths].filter((path) => path !== null)} title={service.title} />
        <aside className="flex flex-col gap-4 min-[961px]:sticky min-[961px]:top-6 min-[961px]:col-start-2 min-[961px]:row-span-2 min-[961px]:row-start-1">
          <Card className="flex flex-col gap-4 p-(--s-pad-card)">
            <b className="text-xl font-bold text-(--s-ink)">{price}</b>
            {facts.length > 0 && (
              <dl className="flex flex-col gap-2 text-sm">
                {facts.map(({ label, value }) => (
                  <div key={label} className="flex items-baseline justify-between gap-4">
                    <dt className="text-(--s-muted)">{label}</dt>
                    <dd className="font-semibold text-(--s-ink)">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <ContactBox
              chat={{ kind: "service", id: service.id }}
              path={`/freelancers/services/${service.id}`}
              save={<SaveButton wide kind="service" id={service.id} name={service.title} saved={saved && saved.has(service.id)} page={`/services/${service.shortId}`} />}
            />
          </Card>
          <Card className="relative flex items-center gap-3.5 p-(--s-pad-card) transition-shadow duration-150 hover:shadow-(--s-shadow-hover) has-[a:focus-visible]:border-(--s-primary)">
            <Avatar name={freelancer.name} src={freelancerImageUrl(freelancer.photoPath)} size={52} />
            <div className="min-w-0">
              <Link href={`/freelancers/${freelancer.username}`} className="block truncate font-bold text-(--s-ink) outline-none after:absolute after:inset-0">
                <bdi>{freelancer.name}</bdi>
              </Link>
              <span className="block truncate text-[13px] text-(--s-muted)">
                <bdi>{freelancer.jobTitle}</bdi>
              </span>
              {!freelancer.isAvailable && <span className="text-xs font-semibold text-(--s-subtle)">{t("busy")}</span>}
            </div>
          </Card>
        </aside>

        <div className="flex min-w-0 flex-col gap-9">
          <section className="flex flex-col gap-2.5">
            <h2 className={DETAIL_HEADING}>{t("service.about")}</h2>
            <Prose>{service.description}</Prose>
          </section>
          {service.faqs.length > 0 && (
            <section>
              <h2 className={DETAIL_HEADING}>{t("service.faqs")}</h2>
              <div className="mt-1 divide-y divide-(--s-line)">
                {service.faqs.map((faq, index) => (
                  <details key={index} className="group">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-3.5 text-[15px] font-semibold text-(--s-ink) [&::-webkit-details-marker]:hidden">
                      <bdi className="min-w-0 [overflow-wrap:anywhere]">{faq.q}</bdi>
                      <ChevronDown aria-hidden className="size-5 shrink-0 text-(--s-subtle) transition-transform duration-150 group-open:rotate-180" />
                    </summary>
                    <div className="pb-4">
                      <Prose>{faq.a}</Prose>
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}
          {service.ratings.length > 0 && <Ratings ratings={service.ratings} locale={locale} />}
        </div>
      </div>

      {service.similar.length > 0 && (
        <section className="mt-6 flex flex-col gap-4">
          <h2 className={DETAIL_HEADING}>{t("service.similar")}</h2>
          <ServiceGrid cards={service.similar} names={talentCategoryNames(categories, locale)} />
        </section>
      )}
    </>
  );
}

async function Ratings({ ratings, locale }: { ratings: PublicService["ratings"]; locale: string }) {
  const [t, tOverview] = await Promise.all([getTranslations("public.service"), getTranslations("overview")]);
  return (
    <section>
      <h2 className={DETAIL_HEADING}>{t("ratings")}</h2>
      <ul className="mt-1 divide-y divide-(--s-line)">
        {ratings.map((rating) => (
          <li key={rating.id} className="flex flex-col gap-1.5 py-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <b className="text-sm font-bold text-(--s-ink)">
                <bdi>{rating.storeName ?? tOverview("closedStore")}</bdi>
              </b>
              <Stars value={rating.stars} />
              <time dateTime={rating.createdAt} className="text-xs text-(--s-subtle)">
                {formatDate(rating.createdAt, locale)}
              </time>
            </div>
            {rating.comment && <Prose>{rating.comment}</Prose>}
          </li>
        ))}
      </ul>
    </section>
  );
}
