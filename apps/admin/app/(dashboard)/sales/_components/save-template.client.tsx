"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Field, FieldLabel } from "@workspace/ui/components/field";
import { Input } from "@workspace/ui/components/input";
import { checkForm, hoursError, refusalOf, toCount, type FormErrors, type SalesForm } from "../_lib/sales-form.lib";
import { COPY, PROBLEMS } from "../_lib/sales.copy";
import { saveTemplateAction } from "../sales.server";
import { AskDialog } from "./ask-dialog.client";

const text = COPY.person;

/** Keeps the values of a person's form as a new template. Mistakes in them go back to the form. */
export function SaveTemplateDialog({
  open,
  onClose,
  form,
  savedSalary,
  onErrors,
}: {
  open: boolean;
  onClose: () => void;
  form: SalesForm;
  savedSalary: number | null;
  onErrors: (errors: FormErrors) => void;
}) {
  const [name, setName] = useState("");
  return (
    <AskDialog
      open={open}
      onClose={onClose}
      title={text.saveTemplate}
      text={text.saveTemplateHint}
      confirmLabel={COPY.save}
      run={async () => {
        if (!name.trim()) return PROBLEMS.templateName;
        const checked = checkForm(form, { withPerson: false, withPlan: true, savedSalary });
        const hours = hoursError(form.hoursPerDay);
        if (!checked.ok || hours) {
          onErrors({ ...(checked.ok ? {} : checked.errors), ...(hours && { hoursPerDay: hours }) });
          return null;
        }
        const answer = await saveTemplateAction({
          name: name.trim(),
          role: form.role,
          employmentType: form.employmentType,
          hoursPerDay: toCount(form.hoursPerDay)!,
          rules: checked.rules!,
          ...(checked.pay && { pay: { salary: checked.pay.salary } }),
        }).catch(() => ({ ok: false as const, error: "failed" as const }));
        if (!answer.ok) return refusalOf(answer).error;
        toast.success(text.templateSaved);
        setName("");
        return null;
      }}
    >
      <Field className="gap-1.5">
        <FieldLabel htmlFor="sales-template-name">{text.templateName}</FieldLabel>
        <Input id="sales-template-name" dir="auto" maxLength={80} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
    </AskDialog>
  );
}
