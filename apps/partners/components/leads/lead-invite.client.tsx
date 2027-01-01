"use client";

import { useRef } from "react";
import { Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { InviteLocale } from "@workspace/lib/sales/invites";
import { Dialog, DialogContent, DialogTrigger } from "@workspace/ui/components/dialog";
import { useInviteWindow, WindowTitle } from "@/components/invite/invite-parts.client";
import { TeamInviteForm } from "@/components/invite/team-invite-form.client";
import { Button, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { inviteFromLead, leadInvite, type LeadFacts } from "./leads.lib";

/** The invite of a lead: the window of the invites page, filled in. It stays while that window is open, so what was done can be read. */
export function LeadInvite({ lead, onAddEmail }: { lead: LeadFacts; onAddEmail: () => void }) {
  const t = useTranslations("team.leads.invite");
  const tStates = useTranslations("team.invites.states");
  const tInvites = useTranslations("team.invites");
  const tCommon = useTranslations("common");
  const locale = useLocale() as InviteLocale;
  const { open, onOpenChange, setBusy, onAnswer } = useInviteWindow();
  const offer = leadInvite(lead);
  const invites = useRef<HTMLAnchorElement>(null);
  if (!offer && !open) return null;
  return (
    <SectionCard icon={Send} title={t("title")} description={offer === "needs_email" ? t("needsEmail") : t("body")}>
      {lead.inviteState && (
        <p className="text-[13px]">
          {t("state", { state: tStates(lead.inviteState as Parameters<typeof tStates>[0]) })} ·{" "}
          <Link ref={invites} href="/team/invites" className="font-semibold text-(--s-link)">
            {t("list")}
          </Link>
        </p>
      )}
      {offer === "needs_email" && (
        <Button variant="outline" size="sm" className="self-start" onClick={onAddEmail}>
          {t("addEmail")}
        </Button>
      )}
      <Dialog open={open} onOpenChange={onOpenChange}>
        {(offer === "invite" || offer === "again") && (
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="self-start">
              {t(offer === "again" ? "again" : "open")}
            </Button>
          </DialogTrigger>
        )}
        <DialogContent
          closeLabel={tCommon("close")}
          className="gap-4 max-[600px]:p-4 sm:max-w-[640px]"
          onCloseAutoFocus={(event) => {
            // Once invited, the button that opened the window is gone.
            if (offer !== "waiting" || !invites.current) return;
            event.preventDefault();
            invites.current.focus();
          }}
        >
          <WindowTitle title={t("open")} body={tInvites("private")} />
          <TeamInviteForm initial={inviteFromLead(lead, locale)} onBusy={setBusy} onAnswer={onAnswer} />
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
