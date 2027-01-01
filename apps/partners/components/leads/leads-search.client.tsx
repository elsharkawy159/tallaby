"use client";

import { useTranslations } from "next-intl";
import { searchLeads } from "@/actions/leads";
import { ListSearch } from "@/components/list-search.client";
import { LeadsTable } from "./leads-table";

/** Searches every lead of the page's owner, or of their team. */
export function LeadsSearch({ team, today, children }: { team: boolean; today: string; children: React.ReactNode }) {
  const t = useTranslations("team.leads.search");
  return (
    <ListSearch
      search={(input) => searchLeads({ ...input, team })}
      label={t(team ? "labelTeam" : "label")}
      unavailable={t("unavailable")}
      count={(count) => t("found", { count })}
      table={(rows) => <LeadsTable rows={rows} today={today} withOwner={team} />}
    >
      {children}
    </ListSearch>
  );
}
