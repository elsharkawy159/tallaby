"use client";

import { useId } from "react";
import { Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { HAND_STATUSES, type LeadStatus } from "@workspace/lib/sales/leads";
import { setLeadStatus } from "@/actions/leads";
import { Button, SectionCard, SelectInput } from "@/components/ui";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { LeadStatusBadge } from "./lead-parts";
import { LeadRefusal } from "./lead-fields.client";
import type { LeadView } from "./leads.lib";

type Answer = Awaited<ReturnType<typeof setLeadStatus>>;

/** Another status without a contact. Saved with its button: a menu that saved by itself would do so on every arrow key. */
export function LeadStatusForm({ lead }: { lead: Pick<LeadView, "id" | "status"> }) {
  const t = useTranslations("team.leads.status");
  const tStatuses = useTranslations("team.leads.statuses");
  const id = useId();
  const { pending, result, run } = useServerAction(setLeadStatus, { error: "generic" } as Answer, ({ error }) => void (error === null && toast.success(t("saved"))));
  const byHand = HAND_STATUSES.includes(lead.status);
  return (
    <SectionCard icon={Flag} title={<label htmlFor={byHand ? id : undefined}>{t("title")}</label>} description={byHand ? undefined : t("system")}>
      {byHand ? (
        <form
          method="post"
          className="flex gap-2"
          onSubmit={onSubmitFields((field) => {
            const status = field("status") as LeadStatus;
            if (pending) return;
            if (status === lead.status) return void toast.info(t("same"));
            run({ leadId: lead.id, from: lead.status, status });
          })}
        >
          <div className="min-w-0 flex-1">
            <SelectInput key={lead.status} id={id} name="status" defaultValue={lead.status}>
              {HAND_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {tStatuses(status)}
                </option>
              ))}
            </SelectInput>
          </div>
          <Button type="submit" variant="outline" aria-disabled={pending || undefined} aria-busy={pending} className="h-(--s-h-field)">
            {t("save")}
          </Button>
        </form>
      ) : (
        <div>
          <LeadStatusBadge status={lead.status} />
        </div>
      )}
      {!pending && result?.error && <LeadRefusal refused={result} untyped />}
    </SectionCard>
  );
}
