"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { leadForm, type LeadForm } from "@workspace/lib/sales/leads";
import { Dialog, DialogContent, DialogTrigger } from "@workspace/ui/components/dialog";
import { addLead } from "@/actions/leads";
import { WindowTitle } from "@/components/invite/invite-parts.client";
import { Button } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { useServerAction } from "@/lib/use-server-action.client";
import { LeadFields, LeadRefusal, useLeadFields } from "./lead-fields.client";

const EMPTY: LeadForm = leadForm({ businessName: null, contactName: null, phone: null, email: null, industry: null, city: null, website: null, source: null, score: null, nextFollowUp: null, socialLinks: [], note: null });
type Answer = Awaited<ReturnType<typeof addLead>>;

/** Adds a lead by hand, then opens its page. Closing the window keeps what was typed until the page is left. */
export function AddLead({ today }: { today: string }) {
  const t = useTranslations("team.leads.add");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const fields = useLeadFields(today);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const { pending, result, run, reset } = useServerAction(addLead, { error: "generic" } as Answer, (answer) => {
    if (answer.error === "invalid") fields.mark(answer.fields ?? []);
    if (answer.error !== null) return;
    setOpen(false);
    setForm(EMPTY);
    router.push(`/team/leads/${answer.leadId}`);
  });
  return (
    <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden />
          {t("open")}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon("close")} className="gap-4 max-[600px]:p-4 sm:max-w-[640px]">
        <WindowTitle title={t("title")} body={t("body")} />
        <form
          method="post"
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (pending) return;
            reset();
            const input = fields.changes(form, EMPTY);
            if (input) run(input);
          }}
        >
          <LeadFields
            form={form}
            fields={fields}
            onChange={(field, value) => {
              setForm((now) => ({ ...now, [field]: value }));
              fields.fixed(field);
              reset();
            }}
          />
          {!pending && result?.error && <LeadRefusal refused={result} typing />}
          <Button type="submit" aria-disabled={pending || undefined} aria-busy={pending} className="self-start max-[600px]:w-full">
            {t(pending ? "saving" : "save")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
