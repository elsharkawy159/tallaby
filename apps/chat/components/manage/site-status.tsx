import { getFormatter, getTranslations } from "next-intl/server";
import { readSiteStatus, type ChatScope } from "@workspace/chat-agent";
import { Button, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";

/** On every page of a website: the days and replies left. */
export async function SiteStatusLine({ scope, plans = true }: { scope: ChatScope; /** With a link to the plans. */ plans?: boolean }) {
  const [t, format, status] = await Promise.all([getTranslations("manage.status"), getFormatter(), readSiteStatus(scope)]);
  const { state, left, limit, until, daysLeft, verified } = status;
  // A plan ends at midnight: its last day is the one before.
  const day = until && format.dateTime(new Date(new Date(until).getTime() - 1), { day: "numeric", month: "long", timeZone: "Africa/Cairo" });
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-(--s-muted)">
      <StatusBadge tone={state === "ended" ? "danger" : state === "waiting" ? "muted" : state === "trial" ? "warning" : "success"}>{t(state)}</StatusBadge>
      {state === "trial" && <span>{t("days", { count: daysLeft })}</span>}
      {state === "plan" && day && <span>{t("until", { day })}</span>}
      {(state === "trial" || state === "plan") && <span>{t("replies", { left, limit })}</span>}
      {state === "ended" && <span>{t("endedBody")}</span>}
      {plans && (state === "trial" || state === "ended") && (
        <Button asChild variant={state === "ended" ? "amber" : "mini"} size="sm">
          <Link href="/plan">{t("choose")}</Link>
        </Button>
      )}
      {!verified && state !== "ended" && (
        <Button asChild variant="mini" size="sm">
          <Link href={`/start/${scope.siteId}/install`}>{t("install")}</Link>
        </Button>
      )}
    </div>
  );
}
