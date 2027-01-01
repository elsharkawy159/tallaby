"use client";

import { useId, useState } from "react";
import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { INVITE_INDUSTRIES, INVITE_LINKS_MAX } from "@workspace/lib/sales/invites";
import { changesOf, LEAD_FORM_FIELDS, leadFields, type LeadForm, type LeadFormField, type LeadInput } from "@workspace/lib/sales/leads";
import { cn } from "@workspace/ui/lib/utils";
import type { LeadRefused } from "@/actions/leads";
import { Field, invalidProps, Note, SelectInput, TextInput } from "@/components/ui";
import { fieldClass } from "@/components/ui/fields";
import { Link } from "@/i18n/navigation";
import { fieldErrors } from "@/lib/field-errors.lib";
import { useLeadError } from "./use-lead-error.client";

export const AREA = `${fieldClass} h-auto min-h-[76px] resize-y py-2.5 leading-[1.7]`;
const INPUTS: Partial<Record<LeadFormField, React.ComponentProps<"input">>> = {
  phone: { type: "tel", inputMode: "tel", dir: "ltr" },
  email: { inputMode: "email", dir: "ltr" },
  website: { inputMode: "url", dir: "ltr" },
  score: { inputMode: "numeric" },
  nextFollowUp: { type: "date" },
};
const HINTS = ["phone", "score", "socialLinks", "source"] as const satisfies readonly LeadFormField[];

/** Which fields of a lead's form are wrong, and the first of them in focus. */
export function useLeadFields() {
  const form = useId();
  const [wrong, setWrong] = useState<string[]>([]);
  const id = (field: LeadFormField) => `${form}${field}`;
  const mark = (fields: string[]) => {
    setWrong(fields);
    const first = LEAD_FORM_FIELDS.find((field) => fields.includes(field));
    // After an answer the fields are still being drawn.
    if (first) requestAnimationFrame(() => document.getElementById(id(first))?.focus());
  };
  return {
    id,
    wrong,
    mark,
    fixed: (field: LeadFormField) => setWrong((now) => now.filter((one) => one !== field)),
    /** What changed, or null after marking what can't be saved. Asked here first: each try on the server counts for the day. */
    changes(typed: LeadForm, base: LeadForm): LeadInput | null {
      const changed = changesOf(typed, base);
      const refused = "wrong" in changed ? changed.wrong : fieldErrors(leadFields, changed.fields);
      mark(refused);
      return refused.length || "wrong" in changed ? null : changed.fields;
    },
  };
}

/** Every field of a lead. What is typed lives in the form around it, so an answer never takes it away. */
export function LeadFields({ form, onChange, fields: { id, wrong } }: { form: LeadForm; onChange: (field: LeadFormField, value: string) => void; fields: ReturnType<typeof useLeadFields> }) {
  const t = useTranslations("team.leads");
  const tInvites = useTranslations("team.invites");
  const hintOf = (field: LeadFormField) => {
    const hint = HINTS.find((one) => one === field);
    return hint && t(`hints.${hint}`, { max: INVITE_LINKS_MAX });
  };
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4 max-[720px]:grid-cols-1">
      {LEAD_FORM_FIELDS.map((field) => {
        const isLong = field === "socialLinks" || field === "note";
        const error = wrong.includes(field) && t(`wrong.${field}`, { max: INVITE_LINKS_MAX });
        const props = { id: id(field), name: field, value: form[field], onChange: (event: { target: { value: string } }) => onChange(field, event.target.value), ...invalidProps(id(field), error) };
        return (
          <Field key={field} label={t(`fields.${field}`)} note={hintOf(field)} htmlFor={id(field)} error={error} className={isLong ? "col-span-full" : undefined}>
            {field === "industry" ? (
              <SelectInput {...props}>
                <option value="">{tInvites("pickIndustry")}</option>
                {INVITE_INDUSTRIES.map((industry) => (
                  <option key={industry} value={industry}>
                    {tInvites(`industries.${industry}`)}
                  </option>
                ))}
              </SelectInput>
            ) : isLong ? (
              <textarea rows={3} autoComplete="off" dir={field === "socialLinks" ? "ltr" : "auto"} {...props} className={cn(AREA, "text-start")} />
            ) : (
              <TextInput autoComplete="off" {...INPUTS[field]} {...props} className="text-start" />
            )}
          </Field>
        );
      })}
    </div>
  );
}

/** Why nothing was saved, with the way to the lead that is in the way when this person may open it. */
export function LeadRefusal({ refused, typing, children }: { refused: LeadRefused; typing?: boolean; children?: React.ReactNode }) {
  const t = useTranslations("team.leads.errors");
  const say = useLeadError({ typing });
  return (
    <Note role="alert" tone={refused.error === "changed" ? "amber" : "danger"} icon={AlertCircle}>
      {say(refused.error)}{" "}
      {refused.leadId && (
        <Link href={`/team/leads/${refused.leadId}`} className="font-semibold underline">
          {t("openOther")}
        </Link>
      )}
      {children}
    </Note>
  );
}
