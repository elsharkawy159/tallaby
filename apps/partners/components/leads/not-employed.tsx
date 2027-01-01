import { CalendarClock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { TeamMember } from "@workspace/lib/sales/server";
import { Card, EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/i18n/format.lib";

/** In place of any leads, merchants or people, before somebody's first day or once they can't work with them. */
export function NotEmployed({ member: { joinedOn }, today, of = "leads" }: { member: Pick<TeamMember, "joinedOn">; today: string; of?: "leads" | "merchants" | "people" }) {
  const [t, locale] = [useTranslations(`team.${of}.empty`), useLocale()];
  const starts = joinedOn > today;
  return (
    <Card>
      <EmptyState icon={CalendarClock} title={starts ? t("start.title", { date: formatDate(`${joinedOn}T12:00:00Z`, locale) }) : t("unavailable.title")} description={t(starts ? "start.body" : "unavailable.body")} />
    </Card>
  );
}
