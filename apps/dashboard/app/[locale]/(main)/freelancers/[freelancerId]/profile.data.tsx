import { after } from "next/server";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { talentCategoryNames } from "@workspace/lib/freelancers";
import { getFreelancerProfile, listTalentCategories, recordFreelancerView } from "@workspace/lib/freelancers/server";
import { SellerCard, SellerCardHeader, Tag } from "@/components/seller-ui";
import { freelancerLinkPath } from "../freelancer-link.lib";
import { freelancersSellerId } from "../freelancers-session.server";
import { FreelancerPhoto, ServiceGrid, ServiceRating } from "../freelancers-ui";
import { ContactButtons, ReportFreelancer, Works } from "../freelancers.client";
import { BackToFreelancers, DealNote, FreelancerFacts } from "../freelancer-details";
import { TalentButtons } from "../talent-links";

export async function ProfileSection({ params }: { params: Promise<{ freelancerId: string }> }) {
  const { freelancerId } = await params;
  const sellerId = await freelancersSellerId(freelancerLinkPath(`/freelancers/${freelancerId}`));
  const profile = await getFreelancerProfile(freelancerId);
  if (!profile) notFound();
  after(() => recordFreelancerView(sellerId, { freelancerId: profile.id, serviceId: null }));
  const [t, locale, categories] = await Promise.all([getTranslations("freelancers"), getLocale(), listTalentCategories()]);

  return (
    <>
      <BackToFreelancers />
      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-3.5 max-[1020px]:grid-cols-1">
        <SellerCard className="flex min-w-0 flex-col gap-4 p-(--s-pad-card)">
          <div className="flex items-center gap-4">
            <FreelancerPhoto name={profile.name} path={profile.photoPath} className="size-20 text-xl max-[600px]:size-16" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <h1 className="text-(length:--s-fs-page) font-bold leading-[1.35] text-(--s-ink) [overflow-wrap:anywhere] max-[600px]:text-[22px]">
                <bdi>{profile.name}</bdi>
              </h1>
              <span className="text-[13.5px] text-(--s-muted) [overflow-wrap:anywhere]">
                <bdi>{profile.jobTitle}</bdi>
              </span>
              <FreelancerFacts country={profile.country} memberSince={profile.memberSince} />
              <ServiceRating count={profile.ratingCount} average={profile.ratingAverage} empty={t("profile.noRatings")} />
            </div>
          </div>
          {profile.bio && (
            <p dir="auto" className="whitespace-pre-line text-[13.5px] leading-[1.9] text-(--s-text) [overflow-wrap:anywhere]">
              {profile.bio}
            </p>
          )}
          {profile.skills.length > 0 && (
            <ul aria-label={t("profile.skills")} className="flex flex-wrap gap-1.5">
              {profile.skills.map((skill) => (
                <li key={skill} className="max-w-full">
                  <Tag className="max-w-full truncate">
                    <bdi>{skill}</bdi>
                  </Tag>
                </li>
              ))}
            </ul>
          )}
        </SellerCard>
        <div className="flex flex-col gap-3.5">
          <SellerCard aria-label={t("contact.title")} className="flex flex-col gap-3.5 p-(--s-pad-card)">
            {profile.id !== sellerId && <TalentButtons freelancerId={profile.id} serviceId={null} />}
            <ContactButtons freelancerId={profile.id} serviceId={null} channels={profile.channels} message={t("contact.profileMessage", { name: profile.name })} />
            <DealNote />
          </SellerCard>
          <ReportFreelancer freelancerId={profile.id} serviceId={null} name={profile.name} />
        </div>
      </div>

      <section aria-labelledby="services" className="flex flex-col gap-3">
        <h2 id="services" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
          {t("profile.services")}
        </h2>
        <ServiceGrid cards={profile.services} categories={talentCategoryNames(categories, locale)} />
      </section>

      {profile.works.length > 0 && (
        <SellerCard aria-labelledby="works">
          <SellerCardHeader id="works" title={t("profile.works")} />
          <Works works={profile.works} />
        </SellerCard>
      )}
    </>
  );
}
