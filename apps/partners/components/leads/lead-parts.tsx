import { useLocale, useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { StatusBadge } from "@/components/ui";
import { formatDate } from "@/lib/i18n/format.lib";
import { dueOf, STATUS_TONES, type LeadItem } from "./leads.lib";

/* Small parts of a lead, for the list, the search and its own page. Without state, so they render on both sides. */

/** What a lead is called. Null when it never had a name, or was forgotten. */
export const nameOf = ({ businessName, contactName }: Pick<LeadItem, "businessName" | "contactName">) => businessName ?? contactName;

export function LeadName({ lead }: { lead: Pick<LeadItem, "businessName" | "contactName" | "forgotten"> }) {
  const t = useTranslations("team.leads");
  const name = nameOf(lead);
  return name ? <bdi className="[overflow-wrap:anywhere]">{name}</bdi> : t(lead.forgotten ? "forgotten" : "noName");
}

export function LeadStatusBadge({ status }: Pick<LeadItem, "status">) {
  return <StatusBadge tone={STATUS_TONES[status]}>{useTranslations("team.leads.statuses")(status)}</StatusBadge>;
}

/** The store of a lead that signed up. For one that counts for somebody else, only that it happened another way. */
export function LeadStore({ merchant }: Pick<LeadItem, "merchant">) {
  const t = useTranslations("team.leads");
  if (!merchant) return null;
  if (merchant === "another") return t("another");
  return merchant.name ? t.rich("store", { name: () => <bdi>{merchant.name}</bdi> }) : t("storeUnnamed");
}

export function FollowUp({ lead, today }: { lead: Pick<LeadItem, "nextFollowUp" | "status">; today: string }) {
  const [t, locale] = [useTranslations("team.leads.due"), useLocale()];
  const due = dueOf(lead, today);
  if (!due) return null;
  const date = formatDate(`${lead.nextFollowUp}T12:00:00Z`, locale);
  return <span className={cn(due === "overdue" && "font-semibold text-destructive", due === "today" && "font-semibold text-accent-ink")}>{due === "later" ? date : due === "today" ? t("today") : t("overdue", { date })}</span>;
}
