"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { ChoiceCard, ChoiceGroup } from "@workspace/ui/components/choice-card";
import { Field, FieldDescription, FieldLabel } from "@workspace/ui/components/field";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Switch } from "@workspace/ui/components/switch";
import { nextMonth, type SalesRole } from "@workspace/lib/sales";
import { SaveBar } from "@/components/admin-ui";
import type { NewPersonPage, PersonPage, TemplateChoice } from "../_lib/sales-pages.server";
import {
  PLAN_FIELDS,
  checkForm,
  egpText,
  emptyForm,
  fillFrom,
  hoursError,
  monthChoices,
  monthList,
  monthName,
  refusalOf,
  sameFields,
  toCount,
  type FormErrors,
  type PersonValues,
  type SalesForm,
  type TemplateValues,
} from "../_lib/sales-form.lib";
import { COPY, FIELD_LABELS, LOCALE_LABELS, PROBLEMS, ROLE_LABELS, ROLE_TEXTS, TYPE_LABELS } from "../_lib/sales.copy";
import { addPersonAction, savePersonAction, saveTemplateAction } from "../sales.server";
import { AskDialog } from "./ask-dialog.client";
import { ChoiceInput, FormProvider, TextInput, fieldId } from "./form-context.client";
import { FormSection, PlanSections, TwoColumns } from "./plan-sections.client";
import { useFormState, useUnsavedWarning } from "./use-form.client";

const text = COPY.person;
const NO_TEMPLATE = "none";
const asOptions = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

/** The plan in force in a month, as the form shows it. Null before the first plan. */
function planAt(page: PersonPage, month: string): (TemplateValues & { templateId: string | null; notes: string }) | null {
  const index = page.plans.findLastIndex((plan) => plan.month <= month);
  const plan = page.plans[index];
  if (!plan) return null;
  const pay = page.pay?.months.find((row) => row.month === plan.month);
  const { role, employmentType, hoursPerDay } = page.person;
  return { role, employmentType, hoursPerDay, rules: plan.rules, templateId: plan.templateId, notes: pay?.notes ?? "", ...(page.pay && { salary: pay?.salary ?? null }) };
}

function personForm(page: PersonPage, month: string): SalesForm {
  const { person } = page;
  const plan = planAt(page, month);
  const form: SalesForm = {
    ...emptyForm(person.joinedOn),
    name: person.name,
    email: person.email,
    phone: person.phone ?? "",
    avatarUrl: person.avatarUrl ?? "",
    employeeNumber: person.employeeNumber ?? "",
    locale: person.locale,
    role: person.role,
    managerId: person.managerId ?? "",
    employmentType: person.employmentType,
    hoursPerDay: String(person.hoursPerDay),
    ...(page.pay && { pay: { salary: plan?.salary == null ? "" : egpText(plan.salary), notes: plan?.notes ?? "", reason: "" } }),
  };
  return plan ? fillFrom(form, plan, "edit") : form;
}

const PERSON_KEYS = ["name", "email", "phone", "avatarUrl", "employeeNumber", "locale", "role", "managerId", "employmentType", "hoursPerDay", "joinedOn"] as const satisfies readonly (keyof PersonValues)[];

/** Only what changed, so an old value never comes back over somebody else's. */
function personPatch(page: PersonPage, person: PersonValues): Partial<PersonValues> | undefined {
  const changed = PERSON_KEYS.filter((key) => person[key] !== page.person[key]);
  return changed.length ? Object.fromEntries(changed.map((key) => [key, person[key]])) : undefined;
}

export function NewPersonForm({ page, today }: { page: NewPersonPage; today: string }) {
  return <PersonForm page={page} person={null} initial={{ ...emptyForm(today), ...(page.pay && { pay: { salary: "", notes: "", reason: "" } }) }} month={page.running} />;
}

export function EditPersonForm({ page, onSaved, onDirty }: { page: PersonPage; onSaved: (lines: string[]) => void; onDirty: (dirty: boolean) => void }) {
  // Somebody without a plan can start now; a plan already running changes from next month.
  const month = page.plans.length ? nextMonth(page.running) : page.running;
  return <PersonForm page={page} person={page} initial={personForm(page, month)} month={month} onSaved={onSaved} onDirty={onDirty} />;
}

function PersonForm({
  page,
  person,
  initial,
  month: firstMonth,
  onSaved,
  onDirty,
}: {
  page: NewPersonPage | PersonPage;
  /** Null for a new person. */
  person: PersonPage | null;
  initial: SalesForm;
  month: string;
  onSaved?: (lines: string[]) => void;
  onDirty?: (dirty: boolean) => void;
}) {
  const router = useRouter();
  const mode = person ? "edit" : "new";
  const [month, setMonth] = useState(firstMonth);
  const base = useMemo(() => (person ? planAt(person, month) : null), [person, month]);
  const [templateId, setTemplateId] = useState<string | null>(base?.templateId ?? null);
  const template = page.templates.find((one) => one.id === templateId) ?? null;
  const { form, filled, api, fill, replace, showErrors } = useFormState(initial, template, mode);
  const [wantsPlan, setWantsPlan] = useState(!person || person.plans.length > 0);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [asking, setAsking] = useState<{ text: string; field: string; then: () => void } | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const added = useRef(false);

  // Only a manager may start without a plan; nobody loses one they have.
  const planOptional = person ? person.plans.length === 0 : form.role === "manager";
  const withPlan = !planOptional || wantsPlan;
  const planFields = form.pay ? [...PLAN_FIELDS, "salary" as const, "notes" as const] : PLAN_FIELDS;
  const planTouched = withPlan && (!person || !base || !sameFields(form, personForm(person, month), planFields) || Boolean(form.pay?.reason.trim()));
  const personTouched = !sameFields(form, initial, PERSON_KEYS);
  const dirty = person ? personTouched || (withPlan && (base !== null ? planTouched : wantsPlan)) : !sameFields(form, initial, [...PERSON_KEYS, ...planFields]);
  const reasonNeeded = Boolean(form.pay && base && month === page.running && planTouched);
  const editedSinceFill = !sameFields(form, filled, mode === "new" ? [...planFields, "role", "employmentType", "hoursPerDay"] : planFields);
  useUnsavedWarning(dirty && !pending);

  // The steps beside the form wait for it: they reload the record under it.
  useEffect(() => onDirty?.(dirty), [dirty, onDirty]);

  /** What the admin typed is never replaced without asking. */
  const orAsk = (field: string, question: string, then: () => void) => (editedSinceFill ? setAsking({ text: question, field, then }) : then());
  const applyChoice = (next: TemplateChoice) => {
    setTemplateId(next.id);
    fill(next);
  };
  const chooseTemplate = (id: string) => {
    const next = page.templates.find((one) => one.id === id);
    if (next) orAsk("sales-template", text.replaceTemplate, () => applyChoice(next));
  };
  const chooseMonth = (next: string) => {
    if (!person) return;
    const plan = planAt(person, next);
    const same = plan !== null && base !== null && JSON.stringify(plan) === JSON.stringify(base);
    // The same plan is in force then: nothing to refill, and typed changes stay.
    if (same || !plan) return setMonth(next);
    orAsk("sales-month", text.replaceMonth, () => {
      const fresh = personForm(person, next);
      const kept = Object.fromEntries(PERSON_KEYS.map((key) => [key, form[key]]));
      setMonth(next);
      setTemplateId(plan.templateId);
      replace({ ...fresh, ...kept });
    });
  };

  const refuse = (answer: Parameters<typeof refusalOf>[0]) => {
    const refusal = refusalOf(answer, form);
    setError(refusal.error);
    setStale(answer.error === "changed");
    if (refusal.fields) showErrors(refusal.fields);
  };

  const save = () => {
    if (busy.current) return;
    setError(null);
    setStale(false);
    const savesPlan = person ? withPlan && planTouched : withPlan;
    const checked = checkForm(form, { withPerson: true, withPlan: savesPlan, savedSalary: base?.salary ?? null, reasonNeeded });
    if (!checked.ok) {
      setError(COPY.fixErrors(Object.keys(checked.errors).length));
      showErrors(checked.errors);
      return;
    }
    const plan = checked.rules ? { rules: checked.rules, templateId: template?.id ?? null } : null;
    busy.current = true;
    startTransition(async () => {
      try {
        if (!person) {
          const answer = await addPersonAction({ person: checked.person!, plan, ...(checked.pay && { pay: checked.pay }) });
          if (!answer.ok) return refuse(answer);
          added.current = true;
          toast.success(text.added);
          router.push(`/sales/people/${answer.memberId}?added=1`);
          return;
        }
        const answer = await savePersonAction({
          memberId: person.person.id,
          revision: person.revision,
          person: personPatch(person, checked.person!),
          ...(plan && { plan: { ...plan, month } }),
          ...(plan && checked.pay && person.pay && { pay: { ...checked.pay, revision: person.pay.revision } }),
        });
        if (!answer.ok) return refuse(answer);
        onSaved?.(savedLines(answer));
        router.refresh();
      } catch {
        refuse({ error: "failed" });
      } finally {
        // Added: no second click while the person's page opens.
        busy.current = added.current;
      }
    });
  };

  const later = person && withPlan ? person.plans.filter((plan) => plan.month > month).map((plan) => plan.month) : [];
  const otherSalary = person?.pay?.months.some((row) => row.month > month && row.salary !== (base?.salary ?? null));
  const managerChoices = page.managers.filter((manager) => manager.id !== person?.person.id).map((manager) => ({ value: manager.id, label: <bdi>{manager.name}</bdi> }));
  // A paused manager keeps their team, but isn't in the list of active ones.
  if (person?.person.managerId && person.managerName && !managerChoices.some((choice) => choice.value === person.person.managerId)) {
    managerChoices.push({ value: person.person.managerId, label: <bdi>{person.managerName}</bdi> });
  }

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
        <FormSection title={text.sections.person}>
          <TwoColumns>
            <TextInput field="name" dir="auto" maxLength={100} />
            <TextInput field="email" type="email" dir="ltr" hint={person ? (person.hasLogin ? text.emailChangeHint : text.emailHint) : text.emailHint} maxLength={254} />
            <TextInput field="phone" type="tel" dir="ltr" hint={COPY.optional} maxLength={40} />
            <TextInput field="employeeNumber" hint={COPY.optional} maxLength={32} />
            <TextInput field="avatarUrl" type="url" dir="ltr" hint={COPY.optional} maxLength={500} />
            <ChoiceInput field="locale" options={asOptions(LOCALE_LABELS)} />
          </TwoColumns>
        </FormSection>

        <FormSection title={text.sections.role}>
          <ChoiceGroup id={fieldId("role")} aria-label={FIELD_LABELS.role} stack columns={2} value={form.role} onValueChange={(role) => api.set({ role: role as SalesRole })}>
            {(Object.keys(ROLE_LABELS) as SalesRole[]).map((role) => (
              <ChoiceCard className="justify-start" key={role} value={role} title={ROLE_LABELS[role]} description={ROLE_TEXTS[role]} indicator />
            ))}
          </ChoiceGroup>
          {person && person.person.role === "manager" && form.role === "specialist" && person.teamSize > 0 && (
            <p role="status" className="text-sm font-medium text-accent-ink">
              {text.roleReleases(person.teamSize)}
            </p>
          )}
          <ChoiceInput field="managerId" hint={text.managerHint} options={[{ value: "", label: COPY.people.noManager }, ...managerChoices]} />
        </FormSection>

        <FormSection title={text.template} hint={text.templateHint}>
          <Field className="gap-1.5">
            <FieldLabel htmlFor="sales-template">{text.template}</FieldLabel>
            <Select value={template?.id ?? NO_TEMPLATE} onValueChange={chooseTemplate}>
              <SelectTrigger id="sales-template" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {!template && (
                  <SelectItem value={NO_TEMPLATE} disabled>
                    {text.noTemplate}
                  </SelectItem>
                )}
                {page.templates.map((one) => (
                  <SelectItem key={one.id} value={one.id}>
                    <bdi>{one.name}</bdi>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {template && api.changed.length > 0 && (
              <FieldDescription className="flex flex-wrap items-center gap-x-3">
                <span role="status">{text.changedCount(api.changed.length)}</span>
                <Button type="button" variant="link" size="sm" className="h-7 px-0" onClick={() => fill(template)}>
                  {text.resetAll}
                </Button>
              </FieldDescription>
            )}
          </Field>
          {planOptional && (
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <Label htmlFor="sales-with-plan">{text.withPlan}</Label>
                <p className="text-[13px] text-muted-foreground">{text.withPlanHint}</p>
              </div>
              <Switch id="sales-with-plan" checked={wantsPlan} onCheckedChange={setWantsPlan} />
            </div>
          )}
        </FormSection>

        <FormSection title={text.sections.employment}>
          <TwoColumns>
            <ChoiceInput field="employmentType" options={asOptions(TYPE_LABELS)} />
            <TextInput field="hoursPerDay" inputMode="decimal" />
            <TextInput field="joinedOn" type="date" />
          </TwoColumns>
        </FormSection>

        {withPlan && <PlanSections />}

        <FormSection title={form.pay ? text.sections.startWithPay : text.sections.start}>
          {withPlan &&
            (person ? (
              <Field className="gap-1.5">
                <FieldLabel htmlFor="sales-month">{text.startMonth}</FieldLabel>
                <Select value={month} onValueChange={chooseMonth}>
                  <SelectTrigger id="sales-month" className="w-full sm:w-72" aria-describedby="sales-month-hint">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {monthChoices(page.running, { withRunning: Boolean(form.pay) || person.plans.every((plan) => plan.month > page.running) }).map((choice) => (
                      <SelectItem key={choice.value} value={choice.value}>
                        {choice.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div id="sales-month-hint" className="space-y-1 text-[13px] text-muted-foreground">
                  {!form.pay && person.plans.some((plan) => plan.month <= page.running) && <p>{text.startRunning}</p>}
                  {later.length > 0 && <p>{keepsRules(later)}</p>}
                  {form.pay && later.length > 0 && otherSalary && <p>{text.keepsSalary}</p>}
                </div>
              </Field>
            ) : (
              <p className="text-sm text-muted-foreground">{text.startNew(monthName(startMonth(form.joinedOn, page.running)))}</p>
            ))}
          {!form.pay ? (
            <p className="text-sm text-muted-foreground">{COPY.payHidden}</p>
          ) : !withPlan ? (
            <p className="text-sm text-muted-foreground">{text.noPlanSalary}</p>
          ) : (
            <>
              <TwoColumns>
                <TextInput field="salary" inputMode="decimal" hint={text.salaryHint} />
              </TwoColumns>
              {reasonNeeded && <TextInput field="reason" multiline dir="auto" maxLength={500} hint={text.reasonHint} />}
              <TextInput field="notes" multiline dir="auto" maxLength={2000} hint={text.notesHint} />
            </>
          )}
          {withPlan && (
            <div>
              <Button type="button" variant="outline" size="sm" onClick={() => setSavingTemplate(true)}>
                {text.saveTemplate}
              </Button>
            </div>
          )}
        </FormSection>

        <SaveBar
          dirty={dirty}
          className="rounded-[14px] border"
          note={
            error && (
              <div role="alert" className="mt-1 space-y-1.5 text-destructive-foreground">
                <p>{error}</p>
                {stale && (
                  <Button type="button" size="sm" variant="outline" onClick={() => router.refresh()}>
                    {COPY.reload}
                  </Button>
                )}
              </div>
            )
          }
        >
          {person && dirty && (
            <Button
              type="button"
              variant="outline"
              disabled={pending}
              onClick={() => {
                setError(null);
                setMonth(firstMonth);
                setTemplateId(planAt(person, firstMonth)?.templateId ?? null);
                setWantsPlan(person.plans.length > 0);
                replace(initial);
              }}
            >
              {text.undo}
            </Button>
          )}
          <Button type="submit" disabled={pending || (person !== null && !dirty)} aria-busy={pending}>
            {pending ? COPY.saving : person ? COPY.save : text.add}
          </Button>
        </SaveBar>
      </form>

      <AskDialog
        open={asking !== null}
        onClose={() => setAsking(null)}
        title={text.replaceTitle}
        text={asking?.text ?? ""}
        confirmLabel={text.replaceConfirm}
        returnTo={asking?.field}
        run={() => {
          asking?.then();
          return null;
        }}
      />
      <SaveTemplateDialog
        open={savingTemplate}
        onClose={() => setSavingTemplate(false)}
        form={form}
        savedSalary={base?.salary ?? null}
        onErrors={(errors) => {
          setSavingTemplate(false);
          setError(COPY.fixErrors(Object.keys(errors).length));
          // After the dialog gives the focus back.
          setTimeout(() => showErrors(errors), 50);
        }}
      />
    </FormProvider>
  );
}

const startMonth = (joinedOn: string, running: string) => (/^\d{4}-\d{2}/.test(joinedOn) && joinedOn.slice(0, 7) > running ? joinedOn.slice(0, 7) : running);
const keepsRules = (months: string[]) => (months.length === 1 ? text.keepsRules(monthList(months)) : text.keepsRulesMany(monthList(months)));

/** What a save did: the month it counts from, the salary months, and what stays. */
function savedLines(answer: { plan: { month: string; laterMonths: string[] } | null; salaryMonths?: string[] }): string[] {
  const { plan, salaryMonths } = answer;
  return [
    text.saved,
    ...(plan ? [text.savedPlan(monthName(plan.month))] : []),
    ...(salaryMonths ? [salaryMonths.length ? text.savedSalary(monthList(salaryMonths)) : text.salaryKept] : []),
    ...(plan?.laterMonths.length ? [keepsRules(plan.laterMonths)] : []),
    ...(plan?.laterMonths.some((month) => salaryMonths && salaryMonths.length > 0 && !salaryMonths.includes(month)) ? [text.keepsSalary] : []),
  ];
}

function SaveTemplateDialog({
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
