"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { ChoiceCard, ChoiceGroup } from "@workspace/ui/components/choice-card";
import type { SalesRole } from "@workspace/lib/sales";
import { Panel, PanelBody, PanelHeader, SaveBar, isolate } from "@/components/admin-ui";
import type { TemplatePage } from "../_lib/sales-pages.server";
import { PLAN_FIELDS, checkForm, egpText, emptyForm, fillFrom, hoursError, refusalOf, sameFields, toCount, type SalesForm } from "../_lib/sales-form.lib";
import { COPY, FIELD_LABELS, PROBLEMS, ROLE_LABELS, TYPE_LABELS } from "../_lib/sales.copy";
import { saveTemplateAction } from "../sales.server";
import { ApplyTemplate } from "./apply-template.client";
import { AskDialog } from "./ask-dialog.client";
import { ChoiceInput, FormProvider, TextInput, fieldId } from "./form-context.client";
import { FormSection, PlanSections, TwoColumns } from "./plan-sections.client";
import { useFormState, useUnsavedWarning } from "./use-form.client";

const text = COPY.templates;
const types = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));

function templateForm({ template, pay }: TemplatePage): SalesForm {
  const empty: SalesForm = { ...emptyForm(""), ...(pay && { pay: { salary: pay.salary == null ? "" : egpText(pay.salary), notes: "", reason: "" } }) };
  return template ? { ...fillFrom(empty, template, "new"), name: template.name } : empty;
}

/** A template's page: its form, putting it away, and giving it to people. */
export function TemplateEditor({ page }: { page: TemplatePage }) {
  const [dirty, setDirty] = useState(false);
  const { template, pay } = page;
  return (
    <>
      <TemplateForm key={`${template?.revision ?? "new"}:${pay?.revision ?? ""}`} page={page} onDirty={setDirty} />
      {template && !template.archived && (
        <ApplyTemplate templateId={template.id} people={page.people} running={page.running} unsaved={dirty} key={`apply:${template.revision}:${pay?.revision ?? ""}`} />
      )}
    </>
  );
}

function TemplateForm({ page, onDirty }: { page: TemplatePage; onDirty: (dirty: boolean) => void }) {
  const router = useRouter();
  const { template, pay } = page;
  const [initial] = useState(() => templateForm(page));
  const { form, api, replace, showErrors } = useFormState(initial, null, "new");
  const [error, setError] = useState<{ text: string; stale: boolean } | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const dirty = !sameFields(form, initial, ["name", "role", "employmentType", "hoursPerDay", ...PLAN_FIELDS, ...(form.pay ? (["salary"] as const) : [])]);
  useUnsavedWarning(dirty && !pending);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  /** Null when it went through. */
  const send = async (values: SalesForm, archived: boolean) => {
    const checked = checkForm(values, { withPerson: false, withPlan: true, savedSalary: pay?.salary ?? null });
    const hours = hoursError(values.hoursPerDay);
    const errors = { ...(checked.ok ? {} : checked.errors), ...(hours && { hoursPerDay: hours }), ...(!values.name.trim() && { name: PROBLEMS.templateName }) };
    if (!checked.ok || Object.keys(errors).length) {
      setError({ text: COPY.fixErrors(Object.keys(errors).length), stale: false });
      showErrors(errors);
      return null;
    }
    const answer = await saveTemplateAction({
      ...(template && { id: template.id, revision: template.revision }),
      name: values.name.trim(),
      role: values.role,
      employmentType: values.employmentType,
      hoursPerDay: toCount(values.hoursPerDay)!,
      rules: checked.rules!,
      archived,
      ...(checked.pay && { pay: { salary: checked.pay.salary, ...(pay?.revision && { revision: pay.revision }) } }),
    }).catch(() => ({ ok: false as const, error: "failed" as const }));
    if (!answer.ok) {
      const refusal = refusalOf(answer, values);
      setError({ text: refusal.error, stale: answer.error === "changed" });
      if (refusal.fields) showErrors(refusal.fields);
    }
    return answer;
  };

  const save = () => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    startTransition(async () => {
      const answer = await send(form, template?.archived ?? false);
      busy.current = Boolean(answer?.ok && !template);
      if (!answer?.ok) return;
      toast.success(COPY.person.templateSaved);
      if (template) router.refresh();
      else router.push(`/sales/templates/${answer.templateId}`);
    });
  };
  // Uses the saved values: it is about the template, not about what is typed now.
  const setArchived = async (archived: boolean) => {
    const answer = await send(initial, archived);
    if (!answer?.ok) return "";
    toast.success(archived ? text.archiveDone : text.restoreDone);
    router.refresh();
    return null;
  };

  return (
    <FormProvider value={api}>
      <form
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <FormSection title={COPY.person.template} hint={template ? text.editNote : undefined}>
          <TextInput field="name" label={text.name} dir="auto" maxLength={80} />
          <ChoiceGroup id={fieldId("role")} aria-label={FIELD_LABELS.role} columns={2} value={form.role} onValueChange={(role) => api.set({ role: role as SalesRole })}>
            {(Object.keys(ROLE_LABELS) as SalesRole[]).map((role) => (
              <ChoiceCard className="justify-start" key={role} value={role} title={ROLE_LABELS[role]} indicator />
            ))}
          </ChoiceGroup>
          <TwoColumns>
            <ChoiceInput field="employmentType" options={types} />
            <TextInput field="hoursPerDay" inputMode="decimal" />
          </TwoColumns>
        </FormSection>
        <PlanSections />
        <Panel>
          <PanelHeader title={COPY.calculator.salary} />
          <PanelBody>
            {form.pay ? (
              <TwoColumns>
                <TextInput field="salary" inputMode="decimal" hint={COPY.optional} />
              </TwoColumns>
            ) : (
              <p className="text-sm text-muted-foreground">{COPY.payHidden}</p>
            )}
          </PanelBody>
        </Panel>
        <SaveBar
          dirty={dirty}
          className="rounded-[14px] border"
          note={
            error && (
              <div role="alert" className="mt-1 space-y-1.5 text-destructive-foreground">
                <p>{error.text}</p>
                {error.stale && (
                  <Button type="button" size="sm" variant="outline" onClick={() => router.refresh()}>
                    {COPY.reload}
                  </Button>
                )}
              </div>
            )
          }
        >
          {template && dirty && (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => {
                replace(initial);
                setError(null);
              }}
            >
              {COPY.person.undo}
            </Button>
          )}
          {template && !dirty && (
            <Button type="button" variant="outline" disabled={pending} onClick={() => setArchiving(true)}>
              {template.archived ? text.restore : text.archive}
            </Button>
          )}
          <Button type="submit" disabled={pending || (template !== null && !dirty)} aria-busy={pending}>
            {pending ? COPY.saving : COPY.save}
          </Button>
        </SaveBar>
      </form>
      {template && (
        <AskDialog
          open={archiving}
          onClose={() => setArchiving(false)}
          title={template.archived ? text.restoreTitle(isolate(template.name)) : text.archiveTitle(isolate(template.name))}
          text={template.archived ? text.restoreText : text.archiveText}
          confirmLabel={template.archived ? text.restore : text.archive}
          run={() => setArchived(!template.archived)}
        />
      )}
    </FormProvider>
  );
}
