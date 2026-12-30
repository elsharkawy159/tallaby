"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { ChoiceCard, ChoiceGroup } from "@workspace/ui/components/choice-card";
import type { SalesRole } from "@workspace/lib/sales";
import { Panel, PanelBody, PanelHeader, SaveBar, isolate } from "@/components/admin-ui";
import { openErrors } from "../_lib/form-errors.lib";
import type { TemplatePage } from "../_lib/sales-pages.server";
import { PLAN_FIELDS, checkForm, egpText, emptyForm, fillFrom, hoursError, sameFields, toCount, type SalesForm } from "../_lib/sales-form.lib";
import { COPY, ERRORS, FIELD_LABELS, PROBLEMS, ROLE_LABELS, TYPE_LABELS } from "../_lib/sales.copy";
import { saveTemplateAction } from "../sales.server";
import { ApplyTemplate } from "./apply-template.client";
import { AskDialog } from "./ask-dialog.client";
import { ChoiceInput, FormProvider, TextInput, fieldId } from "./form-context.client";
import { FormSection, PlanSections, TwoColumns } from "./plan-sections.client";
import { SaveError } from "./save-error.client";
import { useFormState, useUnsavedWarning } from "./use-form.client";
import { useHeldPage } from "./use-held-page.client";

const text = COPY.templates;
const types = Object.entries(TYPE_LABELS).map(([value, label]) => ({ value, label }));

function templateForm({ template, pay }: TemplatePage): SalesForm {
  const empty: SalesForm = { ...emptyForm(""), ...(pay && { pay: { salary: pay.salary == null ? "" : egpText(pay.salary), notes: "", reason: "" } }) };
  return template ? { ...fillFrom(empty, template, "new"), name: template.name } : empty;
}

/** A template's page: its form, putting it away, and giving it to people. */
export function TemplateEditor({ page: sentPage }: { page: TemplatePage }) {
  const router = useRouter();
  const [dirty, setDirty] = useState(false);
  const { page, revision, newer, accept } = useHeldPage(sentPage, `${sentPage.template?.revision ?? "new"}:${sentPage.pay?.revision ?? ""}`, dirty);
  const { template } = page;
  return (
    <>
      <TemplateForm
        key={revision}
        page={page}
        newer={newer}
        onDirty={setDirty}
        onSaved={accept}
        onReload={() => {
          accept();
          router.refresh();
        }}
      />
      {template && !template.archived && <ApplyTemplate templateId={template.id} people={page.people} running={page.running} unsaved={dirty} key={`apply:${revision}`} />}
    </>
  );
}

type FormProps = { page: TemplatePage; newer: boolean; onDirty: (dirty: boolean) => void; onSaved: () => void; onReload: () => void };
const SHOWS = { plan: true, reason: false };

function TemplateForm({ page, newer, onDirty, onSaved, onReload }: FormProps) {
  const router = useRouter();
  const { template, pay } = page;
  const [initial] = useState(() => templateForm(page));
  const { form, api, problem, setProblem, replace, showErrors, refuse } = useFormState(initial, null, "new");
  const [archiving, setArchiving] = useState(false);
  const [, startTransition] = useTransition();
  // From the click until the answer, and on after a save: nothing typed meanwhile could be kept.
  const [sent, setSent] = useState(false);
  const busy = useRef(false);
  const dirty = !sameFields(form, initial, ["name", "role", "employmentType", "hoursPerDay", ...PLAN_FIELDS, ...(form.pay ? (["salary"] as const) : [])]);
  useUnsavedWarning(dirty && !sent);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  /** The answer, or the mistakes that kept it from being sent. */
  const send = async (values: SalesForm, archived: boolean) => {
    const checked = checkForm(values, { withPerson: false, withPlan: true, savedSalary: pay?.salary ?? null });
    const hours = hoursError(values.hoursPerDay);
    const errors = { ...(checked.ok ? {} : checked.errors), ...(hours && { hoursPerDay: hours }), ...(!values.name.trim() && { name: PROBLEMS.templateName }) };
    if (!checked.ok || Object.keys(errors).length) return { ok: false as const, error: "invalid" as const, errors };
    return saveTemplateAction({
      ...(template && { id: template.id, revision: template.revision }),
      name: values.name.trim(),
      role: values.role,
      employmentType: values.employmentType,
      hoursPerDay: toCount(values.hoursPerDay)!,
      rules: checked.rules!,
      archived,
      ...(checked.pay && { pay: { salary: checked.pay.salary, ...(pay?.revision && { revision: pay.revision }) } }),
    }).catch(() => ({ ok: false as const, error: "failed" as const }));
  };

  const save = () => {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    setSent(true);
    startTransition(async () => {
      const answer = await send(form, template?.archived ?? false);
      if (!answer.ok) {
        busy.current = false;
        setSent(false);
        return "errors" in answer ? showErrors(answer.errors) : refuse(answer, SHOWS);
      }
      toast.success(COPY.person.templateSaved);
      if (!template) return router.push(`/sales/templates/${answer.templateId}`);
      onSaved();
      router.refresh();
    });
  };
  // Uses the saved values: it is about the template, not about what is typed now.
  const setArchived = async (archived: boolean) => {
    const answer = await send(initial, archived);
    if (!answer.ok) {
      // Also beside the form's button, where a changed template can be reloaded.
      if (answer.error === "changed") refuse(answer, SHOWS);
      return ERRORS[answer.error];
    }
    toast.success(archived ? text.archiveDone : text.restoreDone);
    router.refresh();
    return null;
  };

  return (
    <FormProvider value={{ ...api, errors: openErrors(api.errors, form, SHOWS) }}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <fieldset disabled={sent} className="flex min-w-0 flex-col gap-5">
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
            note={<SaveError problem={problem} newer={newer} onReload={onReload} />}
          >
            {template && dirty && (
              <Button type="button" variant="outline" onClick={() => replace(initial)}>
                {COPY.person.undo}
              </Button>
            )}
            {template && !dirty && (
              <Button type="button" variant="outline" onClick={() => setArchiving(true)}>
                {template.archived ? text.restore : text.archive}
              </Button>
            )}
            <Button type="submit" disabled={template !== null && !dirty} aria-busy={sent}>
              {sent ? COPY.saving : COPY.save}
            </Button>
          </SaveBar>
        </fieldset>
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
