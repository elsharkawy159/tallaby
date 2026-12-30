import { ArrowLeft, Building2, Clock, MapPin } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { say } from "@workspace/lib/careers";
import type { PublicJob, PublicJobPage } from "@workspace/lib/careers/server";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/i18n/format.lib";
import { jsonLd } from "@/lib/site/site.lib";

export const JsonLd = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;

export const countryName = (code: string, locale: string) => new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? code;

/** "Cairo · Hybrid", or for a remote job the country it hires in. */
export async function jobPlace(job: Pick<PublicJob, "location" | "country" | "workplaceType">): Promise<string> {
  const [t, locale] = await Promise.all([getTranslations("terms.workplace"), getLocale()]);
  return [t(job.workplaceType), job.location || countryName(job.country, locale)].join(" · ");
}

/** "EGP 3,500 – 5,000 a month", or null when the job doesn't show its pay. */
export async function jobPay({ pay }: Pick<PublicJobPage, "pay">): Promise<string | null> {
  if (!pay || (pay.min === null && pay.max === null)) return null;
  const [t, locale] = await Promise.all([getTranslations("terms"), getLocale()]);
  const amount = (value: number) => formatNumber(value, locale);
  const range = pay.min !== null && pay.max !== null && pay.min !== pay.max ? t("range", { min: amount(pay.min), max: amount(pay.max) }) : pay.min !== null ? (pay.max === null ? t("from", { amount: amount(pay.min) }) : amount(pay.min)) : t("upTo", { amount: amount(pay.max!) });
  return t("pay", { range, currency: t(`currency.${pay.currency as "EGP"}`), period: t(`period.${pay.period}`) });
}

export async function JobCard({ job, heading: Heading = "h2" }: { job: PublicJob; heading?: "h2" | "h3" }) {
  const [t, locale, place] = await Promise.all([getTranslations("terms.employment"), getLocale(), jobPlace(job)]);
  return (
    <Card className="group relative flex items-center gap-4 p-5 transition-[border-color,box-shadow] duration-150 hover:border-(--s-outline-hover) hover:shadow-(--s-shadow-hover) max-[600px]:p-4">
      <div className="min-w-0 flex-1">
        <Heading className="text-[16px] leading-[1.5] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
          <Link href={`/jobs/${job.slug}`} className="after:absolute after:inset-0 after:rounded-(--s-r-card)">
            <bdi>{say(job.title, locale)}</bdi>
          </Link>
        </Heading>
        <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-(--s-muted) [&_svg]:size-3.5 [&_svg]:shrink-0">
          {job.department && (
            <li className="flex items-center gap-1.5">
              <Building2 aria-hidden />
              <bdi>{say(job.department.name, locale)}</bdi>
            </li>
          )}
          <li className="flex items-center gap-1.5">
            <Clock aria-hidden />
            {t(job.employmentType)}
          </li>
          <li className="flex items-center gap-1.5">
            <MapPin aria-hidden />
            <bdi>{place}</bdi>
          </li>
        </ul>
      </div>
      <ArrowLeft aria-hidden className="size-5 shrink-0 text-(--s-faint) transition-transform duration-150 group-hover:text-(--s-link) ltr:rotate-180" />
    </Card>
  );
}
