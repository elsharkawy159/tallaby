import { useTranslations } from "next-intl";
import type { TeamPerson } from "@workspace/lib/sales";
import { StatusBadge } from "@/components/ui";

/** What sets one of a manager's people apart. Nothing for who simply works there. */
export function PersonStatus({ status }: Pick<TeamPerson, "status">) {
  const t = useTranslations("team.people.status");
  return status === "active" ? null : <StatusBadge tone={status === "ended" ? "muted" : "warning"}>{t(status)}</StatusBadge>;
}
