"use client";

import { useTranslations } from "next-intl";
import { searchTeamMerchants } from "@/actions/team-merchants";
import { ListSearch } from "@/components/list-search.client";
import { TeamMerchantsTable } from "./merchants-table";

/** Searches every merchant of the page's owner, or for a manager of their team or one `person`, in every stage. A team's are found by name only: their phones and emails are for who has them. */
export function TeamMerchantsSearch({ whose, person, children }: { whose?: string; person?: string; children: React.ReactNode }) {
  const t = useTranslations("team.merchants.search");
  const team = whose !== undefined;
  return (
    <ListSearch
      search={(input) => searchTeamMerchants({ ...input, whose })}
      label={person ? t("labelPerson", { name: person }) : t(team ? "labelTeam" : "label")}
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
