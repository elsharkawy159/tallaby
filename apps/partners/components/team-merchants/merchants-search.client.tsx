"use client";

import { useTranslations } from "next-intl";
import { searchTeamMerchants } from "@/actions/team-merchants";
import { ListSearch } from "@/components/list-search.client";
import { TeamMerchantsTable } from "./merchants-table";

/** Searches every merchant of the page's owner, or of their team, in every stage. A team's are found by name only: their phones and emails are for who has them. */
export function TeamMerchantsSearch({ team = false, children }: { team?: boolean; children: React.ReactNode }) {
  const t = useTranslations("team.merchants.search");
  return (
    <ListSearch
      search={(input) => searchTeamMerchants({ ...input, team })}
      label={t(team ? "labelTeam" : "label")}
      unavailable={t("unavailable")}
      placeholder={team ? t("placeholderTeam") : undefined}
      nothing={team ? t("nothingTeam") : undefined}
      count={(count) => t("found", { count })}
      table={(rows) => <TeamMerchantsTable rows={rows} team={team} />}
    >
      {children}
    </ListSearch>
  );
}
