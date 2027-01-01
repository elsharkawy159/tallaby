import { getFormatter, getTranslations } from "next-intl/server";
import { readSiteStatus, type ChatScope } from "@workspace/chat-agent";
import { Button, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";

/** On every page of a website: the days and replies left. */
export async function SiteStatusLine({ scope }: { scope: ChatScope }) {
  const [t, format, status] = await Promise.all([getTranslations("manage.status"), getFormatter(), readSiteStatus(scope)]);
  const { state, left, limit, until, daysLeft, verified } = status;
  const day = until && format.dateTime(new Date(until), { day: "numeric", month: "long", timeZone: "Africa/Cairo" });
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-(--s-muted)">
      <StatusBadge tone={state === "ended" ? "danger" : state === "waiting" ? "muted" : state === "trial" ? "warning" : "success"}>{t(state)}</StatusBadge>
      {state === "trial" && <span>{t("days", { count: daysLeft })}</span>}
      {state === "plan" && day && <span>{t("until", { day })}</span>}
      {(state === "trial" || state === "plan") && <span>{t("replies", { left, limit })}</span>}
      {state === "ended" && <span>{t("endedBody")}</span>}
      {!verified && state !== "ended" && (
        <Button asChild variant="mini" size="sm">
          <Link href={`/start/${scope.siteId}/install`}>{t("install")}</Link>
        </Button>
      )}
    </div>
  );
}
