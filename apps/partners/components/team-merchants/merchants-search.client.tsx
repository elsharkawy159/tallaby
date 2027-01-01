"use client";

import { useTranslations } from "next-intl";
import { searchTeamMerchants } from "@/actions/team-merchants";
import { ListSearch } from "@/components/list-search.client";
import { TeamMerchantsTable } from "./merchants-table";

/** Searches every merchant of the page's owner, in every stage. */
export function TeamMerchantsSearch({ children }: { children: React.ReactNode }) {
  const t = useTranslations("team.merchants.search");
  return (
    <ListSearch search={searchTeamMerchants} label={t("label")} unavailable={t("unavailable")} count={(count) => t("found", { count })} table={(rows) => <TeamMerchantsTable rows={rows} />}>
      {children}
    </ListSearch>
  );
}
