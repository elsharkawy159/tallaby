import { ArrowRight, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { placeLabel } from "@workspace/lib/places";
import type { FreelancerSummary } from "@workspace/lib/freelancers/server";
import { Note, SellerCard, TextAction } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/i18n/format";
import { FreelancerPhoto, ServiceRating } from "./freelancers-ui";

/* What a service page and a profile page share. Server only: `placeLabel` carries every country's name. */

export function BackToFreelancers() {
  const t = useTranslations("freelancers");
  return (
    <TextAction asChild className="-ms-2.5">
      <Link href="/freelancers">
        <ArrowRight className="ltr:rotate-180" aria-hidden />
        {t("back")}
      </Link>
    </TextAction>
  );
}

export function DealNote() {
  const t = useTranslations("freelancers.contact");
  return <Note icon={ShieldCheck}>{t("note")}</Note>;
}

/** "Egypt · Member since March 2027" */
export function FreelancerFacts({ country, memberSince }: Pick<FreelancerSummary, "country" | "memberSince">) {
  const t = useTranslations("freelancers.profile");
  const locale = useLocale();
  const since = t("since", { date: formatDate(memberSince, locale, { month: "long", year: "numeric" }) });
  return (
    <span className="text-[12.5px] text-(--s-subtle)">{country ? `${placeLabel(country, locale)} · ${since}` : since}</span>
  );
}

/** Who offers the service, with the way to their profile. */
export function FreelancerCard({ freelancer }: { freelancer: FreelancerSummary }) {
  const t = useTranslations("freelancers.profile");
  return (
    <SellerCard aria-label={freelancer.name} className="flex flex-col gap-3 p-(--s-pad-card)">
      <div className="flex items-center gap-3">
        <FreelancerPhoto name={freelancer.name} path={freelancer.photoPath} className="size-12 text-sm" />
        <div className="min-w-0">
          <b className="block truncate text-(length:--s-fs-sub) font-bold text-(--s-ink)">
            <bdi>{freelancer.name}</bdi>
          </b>
          <span className="block truncate text-[12.5px] text-(--s-muted)">
            <bdi>{freelancer.jobTitle}</bdi>
          </span>
        </div>
      </div>
      <ServiceRating count={freelancer.ratingCount} average={freelancer.ratingAverage} empty={t("noRatings")} />
      <FreelancerFacts country={freelancer.country} memberSince={freelancer.memberSince} />
      <TextAction asChild className="-ms-2.5 self-start">
        <Link href={`/freelancers/${freelancer.id}`}>{t("open")}</Link>
      </TextAction>
    </SellerCard>
  );
}
