"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardList } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { isSameForm, LEAD_FORM_FIELDS, leadForm, rebaseForm, type LeadForm, type LeadFormField } from "@workspace/lib/sales/leads";
import { saveLead } from "@/actions/leads";
import { Button, SectionCard } from "@/components/ui";
import { formatDate } from "@/lib/i18n/format.lib";
import { useFocusBack } from "@/lib/use-focus-back.client";
import { useServerAction } from "@/lib/use-server-action.client";
import { LeadFields, LeadRefusal, useLeadFields } from "./lead-fields.client";
import { FollowUp } from "./lead-parts";
import type { LeadFacts } from "./leads.lib";

type Answer = Awaited<ReturnType<typeof saveLead>>;
/** `seenAt`: the version a save must still find. `base`: what that version held. `theirs`: what others changed while this was being typed. */
type Held = { seenAt: string; base: LeadForm; form: LeadForm; theirs: LeadFormField[] };

/** What is known of a lead, and its form. `editing`: the field it starts at, or null while it is only read. */
export function LeadDetails({ lead, today, editing, onEdit }: { lead: LeadFacts; today: string; editing: LeadFormField | null; onEdit: (field: LeadFormField | null) => void }) {
  const t = useTranslations("team.leads.lead");
  const back = useFocusBack<HTMLButtonElement>(editing !== null);
  return (
    <SectionCard icon={ClipboardList} title={t("details")}>
      {editing ? (
        <EditForm lead={lead} today={today} start={editing} onClose={() => onEdit(null)} />
      ) : (
        <>
          <Facts lead={lead} today={today} />
          <Button ref={back} variant="outline" size="sm" className="self-start" onClick={() => onEdit("businessName")}>
            {t("edit")}
          </Button>
        </>
      )}
    </SectionCard>
  );
}

function useFieldWords() {
  const tIndustries = useTranslations("team.invites.industries");
  const locale = useLocale();
  return (field: LeadFormField, value: string) =>
    field === "industry" ? tIndustries(value as Parameters<typeof tIndustries>[0]) : field === "nextFollowUp" ? formatDate(`${value}T12:00:00Z`, locale) : value;
}

/** Only what there is; an address opens without telling that site where the reader came from. */
function Facts({ lead, today }: { lead: LeadFacts; today: string }) {
  const t = useTranslations("team.leads");
  const say = useFieldWords();
  const form = leadForm(lead);
  const shown = LEAD_FORM_FIELDS.filter((field) => form[field] || field === "phone" || field === "email");
  return (
    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 text-[13px] max-[420px]:grid-cols-1">
      {shown.map((field) => (
        <div key={field} className={field === "note" || field === "socialLinks" ? "col-span-full min-w-0" : "min-w-0"}>
          <dt className="text-xs text-(--s-subtle)">{t(`fields.${field}`)}</dt>
          <dd className="m-0 text-(--s-text) [overflow-wrap:anywhere] whitespace-pre-line">
            {!form[field] ? (
              <span className="text-(--s-subtle)">{t("lead.empty")}</span>
            ) : field === "website" || field === "socialLinks" ? (
              form[field].split("\n").map((link) => (
                <a key={link} href={link} target="_blank" rel="noopener noreferrer nofollow" dir="ltr" className="block w-fit max-w-full truncate leading-7 text-(--s-link)">
                  {link.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                </a>
              ))
            ) : field === "nextFollowUp" ? (
              <FollowUp lead={lead} today={today} />
            ) : (
              <bdi dir={field === "phone" || field === "email" ? "ltr" : "auto"}>{say(field, form[field])}</bdi>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function EditForm({ lead, today, start, onClose }: { lead: LeadFacts; today: string; start: LeadFormField; onClose: () => void }) {
  const t = useTranslations("team.leads.lead");
  const tFields = useTranslations("team.leads.fields");
  const tCommon = useTranslations("common");
  const say = useFieldWords();
  const fields = useLeadFields(today);
  const box = useRef<HTMLFormElement>(null);
  const [held, setHeld] = useState<Held>(() => ({ seenAt: lead.updatedAt, base: leadForm(lead), form: leadForm(lead), theirs: [] }));
  const { pending, result, run, reset } = useServerAction(saveLead, { error: "generic" } as Answer, (answer) => {
    if (answer.error === "invalid") fields.mark(answer.fields ?? []);
    if (answer.error !== null) return;
    toast.success(t("saved"));
    onClose();
  });

  // The page came again with another version: somebody saved this lead, or a contact was recorded beside this form.
  // What was typed stays; the rest is as saved.
  if (lead.updatedAt !== held.seenAt) {
    const saved = leadForm(lead);
    const { form, theirs } = rebaseForm(held.form, held.base, saved);
    setHeld({ seenAt: lead.updatedAt, base: saved, form, theirs: isSameForm(saved, held.base) ? held.theirs : [...new Set([...held.theirs, ...theirs])] });
  }

  // The form took the place of the button that was pressed. Only then: the page comes again with every save on it.
  useEffect(() => (box.current?.elements.namedItem(start) as HTMLElement | null)?.focus(), [start]);

  const refused = !pending && result?.error && result.error !== "changed" ? result : null;
  const isChanged = !pending && (result?.error === "changed" || held.theirs.length > 0);
  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-4"
      ref={box}
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        reset();
        const changes = fields.changes(held.form, held.base);
        if (!changes) return;
        if (Object.keys(changes).length === 0) onClose();
        else run({ leadId: lead.id, seenAt: held.seenAt, ...changes });
      }}
    >
      <LeadFields
        form={held.form}
        fields={fields}
        onChange={(field, value) => {
          setHeld((now) => ({ ...now, form: { ...now.form, [field]: value } }));
          fields.fixed(field);
          // A lead that is somebody else's now stays so, whatever is typed.
          if (result?.error !== "not_found") reset();
        }}
      />
      {refused && <LeadRefusal refused={refused} typing />}
      {isChanged && (
        <LeadRefusal refused={{ error: "changed" }}>
          {held.theirs.length > 0 && (
            <>
              <b className="mt-1 block">{t("theirs")}</b>
              <ul className="m-0 list-none p-0">
                {held.theirs.map((field) => (
                  <li key={field} className="[overflow-wrap:anywhere] whitespace-pre-line">
                    {held.base[field] ? (
                      <>
                        {tFields(field)}: <bdi>{say(field, held.base[field])}</bdi>
                      </>
                    ) : (
                      t("emptied", { field: tFields(field) })
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </LeadRefusal>
      )}
      <div className="flex flex-wrap gap-2 max-[600px]:[&>*]:flex-1">
        <Button type="submit" aria-disabled={pending || undefined} aria-busy={pending}>
          {t(pending ? "saving" : "save")}
        </Button>
        <Button variant="outline" aria-disabled={pending || undefined} onClick={() => !pending && onClose()}>
          {tCommon("cancel")}
        </Button>
      </div>
    </form>
  );
}
