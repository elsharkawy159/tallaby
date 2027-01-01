"use client";

import { useState } from "react";
import { Mail, MessagesSquare, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { CONTACT_DAYS, type ContactKind, type LeadFormField } from "@workspace/lib/sales/leads";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { cn } from "@workspace/ui/lib/utils";
import { Button, SectionCard } from "@/components/ui";
import { useFocusBack } from "@/lib/use-focus-back.client";
import { LeadDetails } from "./lead-details.client";
import { LeadInvite } from "./lead-invite.client";
import { nameOf } from "./lead-parts";
import { LeadStatusForm } from "./lead-status.client";
import { contactLinks, type LeadFacts } from "./leads.lib";
import { RecordContact } from "./record-contact.client";

/** Everything somebody does with a lead. `children` is its history. */
export function LeadWork({ lead, today, children }: { lead: LeadFacts; today: string; children: React.ReactNode }) {
  const [editing, setEditing] = useState<LeadFormField | null>(null);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-(--s-gap-page) max-[1020px]:grid-cols-1 max-[600px]:gap-3.5">
      <div className="flex min-w-0 flex-col gap-(--s-gap-page) max-[600px]:gap-3.5">
        <LeadContact lead={lead} today={today} />
        <LeadDetails lead={lead} today={today} editing={editing} onEdit={setEditing} />
      </div>
      <div className="flex min-w-0 flex-col gap-(--s-gap-page) max-[600px]:gap-3.5">
        <LeadStatusForm lead={lead} />
        <LeadInvite lead={lead} onAddEmail={() => setEditing("email")} />
      </div>
      <div className="col-span-full min-w-0">{children}</div>
    </div>
  );
}

const WAYS = [
  { kind: "whatsapp", icon: WhatsAppIcon, label: "whatsapp", to: "whatsappFor" },
  { kind: "call", icon: Phone, label: "call", to: "callFor" },
  { kind: "email", icon: Mail, label: "email", to: "emailFor" },
] as const;

/** The three ways to reach them, above the menu on a phone. Opening an app saves nothing: it offers the form that does. */
function LeadContact({ lead, today }: { lead: LeadFacts; today: string }) {
  const t = useTranslations("team.leads.contact");
  const tLeads = useTranslations("team.leads");
  // A form that is open stays: what was typed in it would be gone.
  const [recording, setRecording] = useState<{ kind: ContactKind; opened: boolean } | null>(null);
  const back = useFocusBack<HTMLButtonElement>(recording !== null);
  const links = contactLinks(lead);
  const ways = WAYS.filter(({ kind }) => links[kind]);
  const name = nameOf(lead) ?? tLeads("noName");
  const counts = lead.mine && !lead.merchant && lead.status !== "registered" && lead.status !== "paid";

  return (
    <SectionCard icon={MessagesSquare} title={t("title")} description={counts ? tLeads(lead.email ? "why" : "whyNoEmail", { days: CONTACT_DAYS }) : undefined}>
      {ways.length === 0 ? (
        <p className="text-[13px] text-(--s-muted)">{t("noPhone")}</p>
      ) : (
        <div
          className={cn(
            "flex gap-2",
            recording ? "max-[600px]:[&>a]:flex-auto max-[600px]:[&>a]:px-2" : "max-[1020px]:fixed max-[1020px]:inset-x-0 max-[1020px]:bottom-[calc(58px+env(safe-area-inset-bottom))] max-[1020px]:z-30 max-[1020px]:border-t max-[1020px]:border-(--s-line) max-[1020px]:bg-(--s-surface) max-[1020px]:p-2.5 max-[1020px]:[&>a]:flex-1",
          )}
        >
          {ways.map(({ kind, icon: Icon, label, to }) => (
            <Button key={kind} asChild variant={kind === "whatsapp" ? "solid" : "outline"}>
              <a href={links[kind]!} aria-label={t(to, { name })} {...(kind === "whatsapp" && { target: "_blank", rel: "noopener noreferrer" })} onClick={() => setRecording((now) => now ?? { kind, opened: true })}>
                <Icon aria-hidden />
                {t(label)}
              </a>
            </Button>
          ))}
        </div>
      )}
      {recording ? (
        <RecordContact lead={lead} today={today} kind={recording.kind} opened={recording.opened} onClose={() => setRecording(null)} />
      ) : (
        <Button ref={back} variant="outline" size="sm" className="self-start" onClick={() => setRecording({ kind: lead.phone ? "call" : "email", opened: false })}>
          {t("open")}
        </Button>
      )}
    </SectionCard>
  );
}
