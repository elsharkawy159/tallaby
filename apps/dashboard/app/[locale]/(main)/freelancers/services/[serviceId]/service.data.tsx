import { after } from "next/server";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { talentCategoryNames } from "@workspace/lib/freelancers";
import { getFreelancerService, listTalentCategories, recordFreelancerView, type FreelancerServiceDetail } from "@workspace/lib/freelancers/server";
import { SellerCard, SellerCardHeader, Tag } from "@/components/seller-ui";
import { formatDate } from "@/lib/i18n/format";
import { StarRating } from "../../../_components/home-ui";
import { freelancerLinkPath } from "../../freelancer-link.lib";
import { freelancersSellerId } from "../../freelancers-session.server";
import { FreelancerPhoto, ServiceGrid, ServicePrice, ServiceRating } from "../../freelancers-ui";
import { ContactButtons, Gallery, ReportFreelancer } from "../../freelancers.client";
import { BackToFreelancers, DealNote, FreelancerCard } from "../../freelancer-details";
import { TalentButtons } from "../../talent-links";

export async function ServiceSection({ params }: { params: Promise<{ serviceId: string }> }) {
  const { serviceId } = await params;
  const sellerId = await freelancersSellerId(freelancerLinkPath(`/freelancers/services/${serviceId}`));
  const service = await getFreelancerService(serviceId);
  if (!service) notFound();
  const { freelancer } = service;
  after(() => recordFreelancerView(sellerId, { freelancerId: freelancer.id, serviceId: service.id }));
  const [t, locale, allCategories] = await Promise.all([getTranslations("freelancers"), getLocale(), listTalentCategories()]);
  const categories = talentCategoryNames(allCategories, locale);
  const facts = [
    service.deliveryDays !== null && { label: t("service.delivery"), value: t("service.days", { days: service.deliveryDays }) },
    service.revisions !== null && { label: t("service.revisions"), value: t("service.revisionsCount", { count: service.revisions }) },
  ].filter((fact) => fact !== false);
  const pictures = [service.coverPath, ...service.galleryPaths].filter((path): path is string => Boolean(path));

  return (
    <>
      <header className="flex flex-col items-start gap-2">
        <BackToFreelancers />
        <h1 className="text-(length:--s-fs-page) font-bold leading-[1.45] text-(--s-ink) [overflow-wrap:anywhere] max-[600px]:text-[22px]">
          <bdi>{service.title}</bdi>
        </h1>
        <div className="flex flex-wrap items-center gap-2.5">
          {categories[service.category] && <Tag tone="info">{categories[service.category]}</Tag>}
          <ServiceRating count={service.ratingCount} average={service.ratingAverage} empty={t("card.new")} />
        </div>
      </header>

      {/* On a phone: pictures, then price and contact, then the text. */}
      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-3.5 max-[1020px]:grid-cols-1">
        {pictures.length > 0 && <Gallery paths={pictures} title={service.title} />}
        <div className="flex flex-col gap-3.5 min-[1021px]:sticky min-[1021px]:top-6 min-[1021px]:col-start-2 min-[1021px]:row-span-3 min-[1021px]:row-start-1">
          <SellerCard aria-label={t("contact.title")} className="flex flex-col gap-3.5 p-(--s-pad-card)">
            <b className="text-(length:--s-fs-head) font-bold text-(--s-ink)">
              <ServicePrice priceFrom={service.priceFrom} currency={service.currency} />
            </b>
            {facts.length > 0 && (
              <dl className="flex flex-col gap-1.5 text-[13px]">
                {facts.map(({ label, value }) => (
                  <div key={label} className="flex items-baseline justify-between gap-3">
                    <dt className="text-(--s-muted)">{label}</dt>
                    <dd className="font-semibold text-(--s-ink)">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {freelancer.id !== sellerId && <TalentButtons freelancerId={freelancer.id} serviceId={service.id} />}
            <ContactButtons
              freelancerId={freelancer.id}
              serviceId={service.id}
              channels={service.channels}
              message={t("contact.serviceMessage", { name: freelancer.name, title: service.title })}
            />
            <DealNote />
          </SellerCard>
          <FreelancerCard freelancer={freelancer} />
          <ReportFreelancer freelancerId={freelancer.id} serviceId={service.id} name={freelancer.name} />
        </div>
        <SellerCard aria-labelledby="about-service" className="min-w-0">
          <SellerCardHeader id="about-service" title={t("service.about")} />
          <p dir="auto" className="whitespace-pre-line p-(--s-pad-card) pt-2.5 text-[13.5px] max-[600px]:px-4 leading-[1.9] text-(--s-text) [overflow-wrap:anywhere]">
            {service.description}
          </p>
          {service.faqs.length > 0 && (
            <section className="flex flex-col gap-3 border-t border-(--s-line-soft) p-(--s-pad-card) max-[600px]:px-4">
              <h3 className="text-(length:--s-fs-sub) font-bold text-(--s-ink)">{t("service.faqs")}</h3>
              <dl className="flex flex-col gap-3 text-[13.5px] leading-[1.8] [overflow-wrap:anywhere]">
                {service.faqs.map((faq, index) => (
                  <div key={index}>
                    <dt dir="auto" className="font-semibold text-(--s-ink)">
                      {faq.q}
                    </dt>
                    <dd dir="auto" className="whitespace-pre-line text-(--s-text)">
                      {faq.a}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </SellerCard>
        <Ratings service={service} />
      </div>

      {service.similar.length > 0 && (
        <section aria-labelledby="similar" className="flex flex-col gap-3">
          <h2 id="similar" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
            {t("service.similar")}
          </h2>
          <ServiceGrid cards={service.similar} categories={categories} />
        </section>
      )}
    </>
  );
}

async function Ratings({ service }: { service: FreelancerServiceDetail }) {
  const [t, locale] = await Promise.all([getTranslations("freelancers"), getLocale()]);
  return (
    <SellerCard aria-labelledby="ratings" className="min-w-0">
      <SellerCardHeader
        id="ratings"
        title={t("rate.heading")}
        description={service.ratings.length > 0 ? <ServiceRating count={service.ratingCount} average={service.ratingAverage} empty="" /> : t("rate.none")}
      />
      <ul className="flex flex-col divide-y divide-(--s-line-soft) px-(--s-pad-card) pb-(--s-pad-card) max-[600px]:px-4">
        {service.ratings.map((rating) => (
          <li key={rating.id} className="flex gap-3 py-3.5 last:pb-0">
            <FreelancerPhoto name={rating.name ?? "?"} path={null} className="size-9 text-xs" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <b className="min-w-0 truncate text-[13px] font-bold text-(--s-ink)">
                  <bdi>{rating.name ?? t("rate.closedAccount")}</bdi>
                </b>
                <span className="text-xs text-(--s-subtle)">{formatDate(rating.createdAt, locale)}</span>
              </div>
              <StarRating value={rating.stars} label={t("rate.star", { count: rating.stars })} />
              {rating.comment && (
                <p dir="auto" className="mt-1 whitespace-pre-line text-[13px] leading-[1.8] text-(--s-text) [overflow-wrap:anywhere]">
                  {rating.comment}
                </p>
              )}
              {rating.reply && (
                <div className="mt-2 border-s-2 border-(--s-line) ps-3 text-[13px] leading-[1.8]">
                  <b className="font-bold text-(--s-ink)">{t("rate.reply", { name: service.freelancer.name })}</b>
                  <p dir="auto" className="whitespace-pre-line text-(--s-text) [overflow-wrap:anywhere]">
                    {rating.reply}
                  </p>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </SellerCard>
  );
}
