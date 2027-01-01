import { CalendarCheck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cairoToday } from "@workspace/lib/products/preorder";
import type { TeamMember } from "@workspace/lib/sales/server";
import { Button, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import { followUps } from "@/lib/leads-view.server";

/** Who waits for this employee today, on their first page, with the way to the list. */
export async function LeadsToday({ member, userId }: { member: TeamMember; userId: string }) {
  const [t, locale] = await Promise.all([getTranslations("team.leads.home"), getLocale()]);
  if (!member.employed) {
    return member.joinedOn > cairoToday() ? <SectionCard icon={CalendarCheck} title={t("title")} description={t("start", { date: formatDate(`${member.joinedOn}T12:00:00Z`, locale) })} /> : null;
  }
  const { today, overdue } = await followUps({ id: member.id, userId });
  return (
    <SectionCard icon={CalendarCheck} title={t("title")} description={today + overdue === 0 ? t("none") : undefined}>
      {today + overdue > 0 && (
        <dl className="m-0 flex flex-wrap gap-x-8 gap-y-2">
          <Count label={t("today")} value={formatNumber(today, locale)} />
          <Count label={t("overdue")} value={formatNumber(overdue, locale)} isLate={overdue > 0} />
        </dl>
      )}
      <Button asChild variant="outline" size="sm" className="self-start">
        <Link href="/team/leads">{t("open")}</Link>
      </Button>
    </SectionCard>
  );
}

const Count = ({ label, value, isLate }: { label: string; value: string; isLate?: boolean }) => (
  <div className="flex flex-col">
    <dt className="text-[13px] text-(--s-muted)">{label}</dt>
    <dd className={`m-0 text-(length:--s-fs-kpi) leading-[1.3] font-bold ${isLate ? "text-destructive" : "text-(--s-ink)"}`}>{value}</dd>
  </div>
);
