import { Contact } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Button, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { newestLeads, type Me } from "@/lib/leads-view.server";
import { LeadName, LeadStatusBadge } from "./lead-parts";

/** The last leads an employee got, on their first page. */
export async function NewestLeads({ me }: { me: Me }) {
  const [t, tEmpty, rows] = await Promise.all([getTranslations("team.performance.newest"), getTranslations("team.leads.empty.none"), newestLeads(me)]);
  return (
    <SectionCard icon={Contact} title={t("title")} description={rows.length === 0 ? tEmpty("body") : undefined}>
      {rows.length > 0 && (
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((lead) => (
            <li key={lead.id} className="flex items-center justify-between gap-3 border-b border-(--s-line-soft) py-1 text-[13px] last:border-b-0">
              <Link href={`/team/leads/${lead.id}`} className="inline-flex min-h-9 min-w-0 items-center font-semibold text-(--s-link) max-[600px]:min-h-10">
                <LeadName lead={lead} />
              </Link>
              <LeadStatusBadge status={lead.status} />
            </li>
          ))}
        </ul>
      )}
      <Button asChild variant="outline" size="sm" className="self-start">
        <Link href="/team/leads?view=all">{t("all")}</Link>
      </Button>
    </SectionCard>
  );
}
