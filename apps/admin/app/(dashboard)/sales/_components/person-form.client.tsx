"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { ChoiceCard, ChoiceGroup } from "@workspace/ui/components/choice-card";
import { Field, FieldDescription, FieldLabel } from "@workspace/ui/components/field";
import { Label } from "@workspace/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Switch } from "@workspace/ui/components/switch";
import type { SalesRole } from "@workspace/lib/sales";
import { SaveBar } from "@/components/admin-ui";
import { openErrors } from "../_lib/form-errors.lib";
import { PERSON_KEYS, firstMonth, newPlanMonth, personForm, personPatch, planAt, planFieldsOf, planShown, planTouched, putAwayTemplate, savedLines } from "../_lib/person-plan.lib";
import type { NewPersonPage, PersonPage, TemplateChoice } from "../_lib/sales-pages.server";
import { checkForm, emptyForm, losesEdits, monthName, sameFields, type SalesForm } from "../_lib/sales-form.lib";
import { COPY, FIELD_LABELS, LOCALE_LABELS, ROLE_LABELS, ROLE_TEXTS, TYPE_LABELS } from "../_lib/sales.copy";
import { addPersonAction, savePersonAction } from "../sales.server";
import { AskDialog } from "./ask-dialog.client";
import { CreditChange } from "./credit-change.client";
import { ChangedMark, ChoiceInput, FormProvider, TextInput, fieldId } from "./form-context.client";
import { FormSection, PlanSections, TwoColumns } from "./plan-sections.client";
import { PlanStart } from "./plan-start.client";
import { SaveError } from "./save-error.client";
import { SaveTemplateDialog } from "./save-template.client";
import { useFormState, useUnsavedWarning } from "./use-form.client";

const text = COPY.person;
const NO_TEMPLATE = "none";
const asOptions = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

export function NewPersonForm({ page, today }: { page: NewPersonPage; today: string }) {
  return <PersonForm page={page} person={null} initial={{ ...emptyForm(today), ...(page.pay && { pay: { salary: "", notes: "", reason: "" } }) }} month={page.running} />;
}

type EditProps = {
  page: PersonPage;
  /** Another admin saved since: what is typed here can't be saved any more. */
  newer: boolean;
  onSaved: (lines: string[]) => void;
  onDirty: (dirty: boolean) => void;
  onReload: () => void;
};
export function EditPersonForm({ page, ...rest }: EditProps) {
  const month = firstMonth(page);
  return <PersonForm page={page} person={page} initial={personForm(page, month)} month={month} {...rest} />;
}

function PersonForm({
  page,
  person,
  initial,
  month: openingMonth,
  newer = false,
  onSaved,
  onDirty,
  onReload,
}: {
  page: NewPersonPage | PersonPage;
  /** Null for a new person. */
  person: PersonPage | null;
  initial: SalesForm;
  month: string;
} & Partial<Omit<EditProps, "page">>) {
  const router = useRouter();
  const mode = person ? "edit" : "new";
  const [month, setMonth] = useState(openingMonth);
  const [asIs, setAsIs] = useState(false);
  const base = useMemo(() => (person ? planAt(person, month) : null), [person, month]);
  const [templateId, setTemplateId] = useState<string | null>(() => (person ? (planShown(person, month)?.templateId ?? null) : null));
  const template = page.templates.find((one) => one.id === templateId) ?? null;
  const putAway = person && putAwayTemplate(person, templateId);
  const { form, state, api, problem, setProblem, fill, replace, showErrors, refuse } = useFormState(initial, template, mode);
  const [wantsPlan, setWantsPlan] = useState(!person || person.plans.length > 0);
  const [asking, setAsking] = useState<{ text: string; field: string; then: () => void } | null>(null);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [, startTransition] = useTransition();
  // From the click until the answer, and on after a save: nothing typed meanwhile could be kept.
  const [sent, setSent] = useState(false);
  const busy = useRef(false);

  // Only a manager may start without a plan; nobody loses one they have.
  const planOptional = person ? person.plans.length === 0 : form.role === "manager";
  const withPlan = !planOptional || wantsPlan;
  const planFields = planFieldsOf(form);
  const touchedWith = (startsEarlier: boolean) => (person ? planTouched(person, month, form, { wantsPlan, startsEarlier }) : withPlan);
  const savesPlan = touchedWith(asIs);
  // Before the first plan the form shows that one: it starts here after an edit, or when they say so.
  const mayStartAsIs = Boolean(person?.plans.length && !base && !touchedWith(false));
  const dirty = person ? !sameFields(form, initial, PERSON_KEYS) || savesPlan : !sameFields(form, initial, [...PERSON_KEYS, ...planFields]);
  const reasonNeeded = Boolean(form.pay && base && month === page.running && savesPlan);
  const shows = { plan: withPlan, reason: reasonNeeded };
  const errors = openErrors(api.errors, form, shows);
  // What a template without a salary goes back to: the saved one of this month.
  const ownSalary = useMemo(() => (person && personForm(person, month).pay?.salary) || "", [person, month]);
  useUnsavedWarning(dirty && !sent);

  // The steps beside the form wait for it: they reload the record under it.
  useEffect(() => onDirty?.(dirty), [dirty, onDirty]);

  /** What the admin typed is never replaced without asking. */
  const orAsk = (field: string, next: TemplateChoice | null, question: string, then: () => void) => (losesEdits(state, next, mode) ? setAsking({ text: question, field, then }) : then());
  const applyChoice = (next: TemplateChoice) => {
    setTemplateId(next.id);
    fill(next, ownSalary);
  };
  const chooseTemplate = (id: string) => {
    const next = page.templates.find((one) => one.id === id);
    if (next) orAsk("sales-template", next, text.replaceTemplate, () => applyChoice(next));
  };
  const chooseMonth = (next: string) => {
    if (!person) return;
    const plan = planShown(person, next);
    const move = () => {
      setMonth(next);
      setAsIs(false);
    };
    // The same plan is shown then: nothing to refill, and typed changes stay.
    if (JSON.stringify(plan) === JSON.stringify(planShown(person, month))) return move();
    orAsk("sales-month", null, text.replaceMonth, () => {
      const kept = Object.fromEntries(PERSON_KEYS.map((key) => [key, form[key]]));
      move();
      setTemplateId(plan?.templateId ?? null);
      replace({ ...personForm(person, next), ...kept });
    });
  };

  const save = () => {
    if (busy.current) return;
    setProblem(null);
    const checked = checkForm(form, { withPerson: true, withPlan: savesPlan, savedSalary: base?.salary ?? null, reasonNeeded });
    if (!checked.ok) return showErrors(checked.errors);
    const plan = checked.rules ? { rules: checked.rules, templateId } : null;
    const patch = person && personPatch(person, checked.person!);
    // Only written differently, like two spaces in a name: there is nothing to save.
    if (person && !patch && !plan) {
      replace(initial);
      toast.success(text.saved);
      return;
    }
    busy.current = true;
    setSent(true);
    const refused = (answer: Parameters<typeof refuse>[0]) => {
      busy.current = false;
      setSent(false);
      refuse(answer, shows);
    };
    startTransition(async () => {
      try {
        if (!person) {
          const answer = await addPersonAction({ person: checked.person!, plan, ...(checked.pay && { pay: checked.pay }) });
          if (!answer.ok) return refused(answer);
          toast.success(text.added);
          router.push(`/sales/people/${answer.memberId}?added=1`);
          return;
        }
        const answer = await savePersonAction({
          memberId: person.person.id,
          revision: person.revision,
          person: patch ?? undefined,
          ...(plan && { plan: { ...plan, month } }),
          ...(plan && checked.pay && person.pay && { pay: { ...checked.pay, revision: person.pay.revision } }),
        });
        if (!answer.ok) return refused(answer);
        onSaved?.(savedLines(answer));
        router.refresh();
      } catch {
        refused({ error: "failed" });
      }
    });
  };

  const managerChoices = page.managers.filter((manager) => manager.id !== person?.person.id).map((manager) => ({ value: manager.id, label: <bdi>{manager.name}</bdi> }));
  // A paused manager keeps their team, but isn't in the list of active ones.
  if (person?.person.managerId && person.managerName && !managerChoices.some((choice) => choice.value === person.person.managerId)) {
    managerChoices.push({ value: person.person.managerId, label: <bdi>{person.managerName}</bdi> });
  }

  return (
    <FormProvider value={{ ...api, errors }}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <fieldset disabled={sent} className="flex min-w-0 flex-col gap-5">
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
            <ChangedMark field="role" />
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
              <Select value={template?.id ?? putAway?.id ?? NO_TEMPLATE} onValueChange={chooseTemplate}>
                <SelectTrigger id="sales-template" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {putAway && (
                    <SelectItem value={putAway.id} disabled>
                      <bdi>{putAway.name}</bdi> ({text.putAway})
                    </SelectItem>
                  )}
                  {!template && !putAway && (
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
                  <Button type="button" variant="link" size="sm" className="h-7 px-0" onClick={() => fill(template, ownSalary)}>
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
            {person && !sent && form.joinedOn && form.joinedOn !== person.person.joinedOn && (
              <CreditChange memberId={person.person.id} revision={person.revision} change={{ step: "joined", joinedOn: form.joinedOn }} />
            )}
          </FormSection>

          {withPlan && <PlanSections />}

          <FormSection title={form.pay ? text.sections.startWithPay : text.sections.start}>
            {withPlan &&
              (person ? (
                <PlanStart person={person} month={month} onMonth={chooseMonth} asIs={mayStartAsIs ? asIs : null} onAsIs={setAsIs} />
              ) : (
                <p className="text-sm text-muted-foreground">{text.startNew(monthName(newPlanMonth(form.joinedOn, page.running)))}</p>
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
            note={<SaveError problem={problem} newer={newer} onReload={() => onReload?.()} />}
          >
            {person && dirty && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setMonth(openingMonth);
                  setAsIs(false);
                  setTemplateId(planShown(person, openingMonth)?.templateId ?? null);
                  setWantsPlan(person.plans.length > 0);
                  replace(initial);
                }}
              >
                {text.undo}
              </Button>
            )}
            <Button type="submit" disabled={person !== null && !dirty} aria-busy={sent}>
              {sent ? COPY.saving : person ? COPY.save : text.add}
            </Button>
          </SaveBar>
        </fieldset>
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
          // After the dialog gives the focus back.
          setTimeout(() => showErrors(errors), 50);
        }}
      />
    </FormProvider>
  );
}
