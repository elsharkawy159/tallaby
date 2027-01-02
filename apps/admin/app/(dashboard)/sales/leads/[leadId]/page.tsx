import { Suspense } from "react";
import { Contact } from "lucide-react";
import { CallButton, EmailButton, WhatsAppButton } from "@workspace/ui/components/contact-buttons";
import { AdminPage, PageSkeleton, Pill, StatusBadge, dateTime } from "@/components/admin-ui";
import { IdentityHeader } from "../../../_components/entity/identity-header";
import { menuPage } from "../../../_components/layout/sidebar.config";
import { salesContent } from "../../_components/sales-content";
import { KIND_LABELS, LEADS_COPY } from "../../_lib/leads.copy";
import { LeadHistory } from "../_components/lead-history";
import { LeadRecord } from "../_components/lead-record.client";
import { loadLead } from "../_lib/leads-pages.server";

// Without the name: titles stay in the browser's history.
export const metadata = { title: "Lead" };
export const instant = true;

interface PageProps {
  params: Promise<{ leadId: string }>;
}

export default function LeadPage(props: PageProps) {
  return (
    <Suspense fallback={<PageSkeleton kind="detail" />}>
      <LeadContent {...props} />
    </Suspense>
  );
}

async function LeadContent({ params }: PageProps) {
  const { leadId } = await params;
  return salesContent(
    "lead",
    (actorId) => loadLead(actorId, leadId),
    (page) => {
      const { lead } = page;
      const phone = lead.phoneKey && `+${lead.phoneKey}`;
      return (
        <AdminPage
          width="narrow"
          header={
            <IdentityHeader
              back={{ href: "/sales/leads", label: menuPage("/sales/leads").title }}
              icon={Contact}
              title={lead.businessName ?? lead.contactName ?? LEADS_COPY.lead.noName}
              badges={
                <>
                  <StatusBadge kind="lead" status={lead.status} />
                  {lead.forgotten && <Pill>{LEADS_COPY.list.forgotten}</Pill>}
                </>
              }
              subtitle={
                <>
                  {lead.businessName && lead.contactName && (
                    <>
                      <bdi>{lead.contactName}</bdi> ·{" "}
                    </>
                  )}
                  {LEADS_COPY.lead.added(dateTime(lead.createdAt))}
                </>
              }
              contact={
                (phone || lead.email) && (
                  <div className="flex flex-wrap gap-2">
                    <WhatsAppButton phone={phone} label={KIND_LABELS.whatsapp} />
                    <CallButton phone={phone} label={KIND_LABELS.call} />
                    <EmailButton email={lead.email} label={KIND_LABELS.email} />
                  </div>
                )
              }
            />
          }
        >
          <LeadRecord page={page} />
          <LeadHistory history={lead.history} />
        </AdminPage>
      );
    },
  );
}
