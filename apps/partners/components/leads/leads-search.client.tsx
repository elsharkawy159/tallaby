"use client";

import { useTranslations } from "next-intl";
import { searchLeads } from "@/actions/leads";
import { ListSearch } from "@/components/list-search.client";
import { LeadsTable } from "./leads-table";

/** Searches every lead of the page's owner, or for a manager of their team or one `person`: whoever the list is of. */
export function LeadsSearch({ whose, person, today, children }: { whose?: string; person?: string; today: string; children: React.ReactNode }) {
  const t = useTranslations("team.leads.search");
  return (
    <ListSearch
      search={(input) => searchLeads({ ...input, whose })}
      label={person ? t("labelPerson", { name: person }) : t(whose ? "labelTeam" : "label")}
      unavailable={t("unavailable")}
      count={(count) => t("found", { count })}
      table={(rows) => <LeadsTable rows={rows} today={today} withOwner={whose === "team"} />}
    >
      {children}
    </ListSearch>
  );
}
