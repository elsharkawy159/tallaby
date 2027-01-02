import { cache } from "react";
import Image from "next/image";
import { BadgeCheck, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { FREELANCER_LANGUAGES, freelancerImageUrl, talentCategoryNames } from "@workspace/lib/freelancers";
import { getPublicFreelancer, type PublicFreelancer } from "@workspace/lib/freelancers/server";
import { placeLabel } from "@workspace/lib/places";
import { ContactBox, DETAIL_HEADING, JsonLd, Pictures, Prose } from "@/components/public/detail-parts";
import { InviteBox } from "@/components/public/invite-box";
import { ServiceGrid } from "@/components/public/list-parts";
import { SaveButton } from "@/components/public/save-button.client";
import { Reviews } from "@/components/reviews";
import { Rating } from "@/components/service-card";
import { Card } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { resolveLocale } from "@/i18n/routing";
import { formatMonth, formatNumber } from "@/lib/i18n/format.lib";
import { excerpt, pageLanguages, publicMetadata } from "@/lib/public/public.lib";
import { getSavedIds } from "@/lib/saved.server";
import { getCategories } from "@/lib/talent.server";

/** Waits for the profile, so a missing one is a real 404. */
export const instant = false;

type Props = { params: Promise<{ username: string }> };

const readFreelancer = cache(getPublicFreelancer);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [freelancer, t, locale] = await Promise.all([params.then(({ username }) => readFreelancer(username)), getTranslations("public.profile"), getLocale()]);
  if (!freelancer) notFound();
  const { name, jobTitle, bio, photoPath, coverPath, username } = freelancer;
  return publicMetadata({
    path: `/freelancers/${username}`,
    locale: resolveLocale(locale),
    title: t("metaTitle", { name, jobTitle }),
    description: bio ? excerpt(bio) : t("metaDescription", { name, jobTitle }),
    // The same rule as the sitemap (listPublicPages).
    index: Boolean(photoPath && bio),
    image: coverPath ?? photoPath,
  });
}

export default async function FreelancerPage({ params }: Props) {
  const [freelancer, t, tLanguages, locale, categories, saved] = await Promise.all([params.then(({ username }) => readFreelancer(username)), getTranslations("public"), getTranslations("languages"), getLocale(), getCategories(), getSavedIds()]);
  if (!freelancer) notFound();
  const photo = freelancerImageUrl(freelancer.photoPath);
  const cover = freelancerImageUrl(freelancer.coverPath);
  const country = freelancer.country && placeLabel(freelancer.country, locale);
  const facts = [
    { label: t("profile.place"), value: [freelancer.city, country].filter(Boolean).join(t("comma")) },
    { label: t("profile.languages"), value: FREELANCER_LANGUAGES.filter((code) => freelancer.languages.includes(code)).map((code) => tLanguages(code)).join(t("comma")) },
    { label: t("profile.completed"), value: freelancer.completedProjects > 0 && formatNumber(freelancer.completedProjects, locale) },
    { label: t("profile.since"), value: formatMonth(freelancer.memberSince, locale) },
  ].filter(({ value }) => value);

  return (
    <>
      <JsonLd
        data={{
          "@type": "ProfilePage",
          mainEntity: {
            "@type": "Person",
            name: freelancer.name,
            url: pageLanguages(`/freelancers/${freelancer.username}`)[resolveLocale(locale)],
            jobTitle: freelancer.jobTitle,
            ...(freelancer.bio ? { description: excerpt(freelancer.bio, 500) } : {}),
            ...(photo ? { image: photo } : {}),
            ...(country ? { address: { "@type": "PostalAddress", addressCountry: freelancer.country, ...(freelancer.city ? { addressLocality: freelancer.city } : {}) } } : {}),
          },
        }}
      />

      <header>
        <div className="relative aspect-[4/1] min-h-28 w-full overflow-hidden rounded-(--s-r-card) bg-(--tallaby-teal-900)">
          {cover && <Image src={cover} alt="" fill priority sizes="(max-width: 1120px) 100vw, 1040px" className="object-cover" />}
        </div>
        <div className="flex items-end gap-5 px-6 max-[600px]:flex-col max-[600px]:items-start max-[600px]:gap-3 max-[600px]:px-3">
          <Avatar name={freelancer.name} src={photo} size={124} className="relative -mt-12 border-4 border-background" />
          <div className="min-w-0 flex-1 pt-3 max-[600px]:pt-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-[clamp(24px,3vw,32px)] leading-[1.35] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
                <bdi>{freelancer.name}</bdi>
              </h1>
              <span className={freelancer.isAvailable ? "rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success" : "rounded-full bg-(--s-fill) px-2.5 py-1 text-xs font-semibold text-(--s-muted)"}>
                {t(freelancer.isAvailable ? "available" : "busy")}
              </span>
              {freelancer.idVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                  <BadgeCheck aria-hidden className="size-3.5" />
                  {t("idVerified")}
                </span>
              )}
            </div>
            <p className="text-base [overflow-wrap:anywhere] text-(--s-body)">
              <bdi>{freelancer.jobTitle}</bdi>
            </p>
            {freelancer.ratingCount > 0 && <Rating count={freelancer.ratingCount} sum={(freelancer.ratingAverage ?? 0) * freelancer.ratingCount} />}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)_330px] items-start gap-x-8 gap-y-7 max-[960px]:grid-cols-1">
        <Card className="flex flex-col gap-4 p-(--s-pad-card) min-[961px]:sticky min-[961px]:top-6 min-[961px]:col-start-2 min-[961px]:row-start-1">
          <dl className="flex flex-col gap-2 text-sm">
            {facts.map(({ label, value }) => (
              <div key={label} className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-(--s-muted)">{label}</dt>
                <dd className="text-end font-semibold text-(--s-ink)">{value}</dd>
              </div>
            ))}
          </dl>
          <ContactBox
            chat={{ kind: "freelancer", id: freelancer.id }}
            path={`/freelancers/${freelancer.id}`}
            save={<SaveButton wide kind="freelancer" id={freelancer.id} name={freelancer.name} saved={saved && saved.has(freelancer.id)} page={`/freelancers/${freelancer.username}`} />}
          />
          <InviteBox freelancerId={freelancer.id} name={freelancer.name} />
        </Card>
        <div className="flex min-w-0 flex-col gap-9 min-[961px]:col-start-1 min-[961px]:row-start-1">
          {freelancer.bio && (
            <section className="flex flex-col gap-2.5">
              <h2 className={DETAIL_HEADING}>{t("profile.about")}</h2>
              <Prose>{freelancer.bio}</Prose>
            </section>
          )}
          {freelancer.skills.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className={DETAIL_HEADING}>{t("profile.skills")}</h2>
              <ul className="flex flex-wrap gap-2">
                {freelancer.skills.map((skill) => (
                  <li key={skill} className="max-w-full truncate rounded-full bg-(--s-fill) px-3.5 py-1.5 text-[13px] text-(--s-body)">
                    {skill}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {freelancer.ratings.length > 0 && (
            <section className="flex flex-col gap-4">
              <h2 className={DETAIL_HEADING}>{t("service.ratings")}</h2>
              <Reviews reviews={freelancer.ratings} freelancer={freelancer.name} />
            </section>
          )}
        </div>
      </div>

      <section className="mt-3 flex flex-col gap-4">
        <h2 className={DETAIL_HEADING}>{t("nav.services")}</h2>
        <ServiceGrid cards={freelancer.services} names={talentCategoryNames(categories, locale)} />
      </section>

      {freelancer.works.length > 0 && (
        <section className="mt-3 flex flex-col gap-4">
          <h2 className={DETAIL_HEADING}>{t("profile.works")}</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-9 max-[720px]:grid-cols-1">
            {freelancer.works.map((work) => (
              <li key={work.id} className="min-w-0">
                <Work work={work} open={t("profile.openWork")} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Work({ work, open }: { work: PublicFreelancer["works"][number]; open: string }) {
  return (
    <article className="flex flex-col gap-3">
      <Pictures paths={[work.coverPath, ...work.imagePaths]} title={work.title} />
      <div>
        <h3 className="font-bold [overflow-wrap:anywhere] text-(--s-ink)">
          <bdi>{work.title}</bdi>
        </h3>
        {work.description && <Prose>{work.description}</Prose>}
        {work.link && (
          <a href={work.link} target="_blank" rel="nofollow ugc noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 text-[13px] font-semibold text-(--s-link) hover:underline">
            <ExternalLink aria-hidden className="size-3.5" />
            {open}
          </a>
        )}
      </div>
    </article>
  );
}
