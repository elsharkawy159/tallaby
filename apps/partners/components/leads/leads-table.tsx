import { useTranslations } from "next-intl";
import { DataTable, type Column } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { PickLead } from "./bulk.client";
import { FollowUp, LeadName, LeadStatusBadge, LeadStore, nameOf } from "./lead-parts";
import type { LeadItem } from "./leads.lib";

/** Leads in a table, a card each on a phone. The list and the search show the same. */
export function LeadsTable({ rows, today, withOwner }: { rows: LeadItem[]; today: string; withOwner: boolean }) {
  const t = useTranslations("team.leads");
  const tIndustries = useTranslations("team.invites.industries");
  const columns: (Column<LeadItem> | false)[] = [
    {
      key: "lead",
      header: t("columns.lead"),
      phone: "title",
      cell: (lead) => (
        <PickLead lead={lead}>
          <Link href={`/team/leads/${lead.id}`} className="inline-flex min-h-8 items-center font-semibold text-(--s-link)">
            <LeadName lead={lead} />
          </Link>
          {lead.contactName && lead.contactName !== nameOf(lead) && <bdi className="block w-fit max-w-full text-xs text-(--s-subtle) [overflow-wrap:anywhere]">{lead.contactName}</bdi>}
          {lead.merchant && (
            <span className="block text-xs text-(--s-subtle)">
              <LeadStore merchant={lead.merchant} />
            </span>
          )}
        </PickLead>
      ),
    },
    { key: "status", header: t("columns.status"), phone: "end", cell: (lead) => <LeadStatusBadge status={lead.status} /> },
    {
      key: "contact",
      header: t("columns.contact"),
      phone: "wide",
      cell: ({ phone, email }) =>
        (phone || email) && (
          <>
            {phone && (
              <bdi dir="ltr" className="block w-fit whitespace-nowrap">
                {phone}
              </bdi>
            )}
            {email && (
              <bdi dir="ltr" className="block w-fit max-w-full text-xs text-(--s-subtle) [overflow-wrap:anywhere]">
                {email}
              </bdi>
            )}
          </>
        ),
    },
    {
      key: "about",
      header: t("columns.about"),
      phone: "half",
      cell: ({ industry, city }) =>
        (industry || city) && (
          <>
            {industry && <span className="block">{tIndustries(industry)}</span>}
            {city && <bdi className="block w-fit max-w-full text-xs text-(--s-subtle) [overflow-wrap:anywhere]">{city}</bdi>}
          </>
        ),
    },
    { key: "followUp", header: t("columns.followUp"), phone: "half", cell: (lead) => lead.nextFollowUp && <FollowUp lead={lead} today={today} /> },
    withOwner && { key: "owner", header: t("columns.owner"), phone: "half", cell: ({ mine, owner }) => (mine ? t("history.you") : owner ? <bdi>{owner}</bdi> : t("nobody")) },
  ];
  return <DataTable label={t("title")} columns={columns.filter((column) => column !== false)} rows={rows} rowKey={({ id }) => id} />;
}
