"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@workspace/ui/components/field";
import { Input } from "@workspace/ui/components/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Textarea } from "@workspace/ui/components/textarea";
import { HAND_STATUSES, INDUSTRY_LABELS, type LeadStatus } from "@workspace/lib/sales/leads";
import { Panel, PanelBody, PanelHeader, StatusBadge, dateTime, statusMeta } from "@/components/admin-ui";
import { useUnsavedWarning } from "../../_components/use-form.client";
import { LEAD_ERRORS, LEAD_FIELD_LABELS, LEAD_PROBLEMS, LEADS_COPY } from "../../_lib/leads.copy";
import { changesOf, isSameForm, LEAD_FORM_FIELDS, leadForm, type LeadForm, type LeadFormField } from "../_lib/lead-form.lib";
import type { LeadPage } from "../_lib/leads-pages.server";
import { saveLeadAction, setLeadStatusAction, type LeadAnswer } from "../leads.server";
import { AssignDialog } from "./assign-dialog.client";

const text = LEADS_COPY.lead;

/** Everything of a lead that can be read or changed. */
export function LeadRecord({ page }: { page: LeadPage }) {
  const { lead } = page;
  return (
    <>
      {lead.forgotten && <Notice>{text.forgotten}</Notice>}
      {lead.phoneOfMerchant && !lead.forgotten && !lead.merchant && <Notice>{text.phoneOfMerchant}</Notice>}
      <StatusAndOwner page={page} />
      {!lead.forgotten && <LeadDetails page={page} />}
    </>
  );
}

const Notice = ({ children }: { children: ReactNode }) => <p className="rounded-xl border bg-muted/40 px-4 py-3 text-sm">{children}</p>;

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function StatusAndOwner({ page }: { page: LeadPage }) {
  const { lead } = page;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const byHand = !lead.forgotten && HAND_STATUSES.includes(lead.status);
  const owner = lead.owner?.name ?? (lead.team ? LEADS_COPY.list.team(lead.team.name) : LEADS_COPY.list.nobody);

  const setStatus = (status: LeadStatus) =>
    startTransition(async () => {
      setError(null);
      const answer = await setLeadStatusAction({ leadId: lead.id, from: lead.status, status }).catch((): LeadAnswer => ({ ok: false, error: "failed" }));
      if (answer.ok) toast.success(text.statusSaved);
      else setError(answer.error === "changed" ? text.statusChanged : LEAD_ERRORS[answer.error]);
    });

  return (
    <Panel>
      <PanelHeader title={text.statusTitle} />
      <PanelBody>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label={text.status}>
            {byHand ? (
              <Select value={lead.status} onValueChange={(status) => setStatus(status as LeadStatus)} disabled={pending}>
                <SelectTrigger className="w-full" aria-label={text.status} aria-busy={pending}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HAND_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {statusMeta("lead", status).label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <>
                <StatusBadge kind="lead" status={lead.status} />
                {!lead.forgotten && <span className="mt-1 block text-[13px] text-muted-foreground">{text.systemStatus}</span>}
              </>
            )}
            {error && (
              <p role="alert" className="mt-1 text-sm text-destructive-foreground">
                {error}
              </p>
            )}
          </Fact>
          <Fact label={text.owner}>
            <div className="flex flex-wrap items-center gap-2">
              <bdi>{owner}</bdi>
              {!lead.forgotten && (
                <Button type="button" variant="outline" size="sm" onClick={() => setAssigning(true)}>
                  {text.change}
                </Button>
              )}
            </div>
          </Fact>
          {lead.lastContactedAt && <Fact label={text.lastContacted}>{dateTime(lead.lastContactedAt)}</Fact>}
          {lead.merchant && (
            <Fact label={text.merchant}>
              {lead.merchant === "another" ? (
                text.another
              ) : (
                <Link href={`/sellers/${lead.merchant.id}`} className="font-medium text-primary-ink hover:underline">
                  <bdi>{lead.merchant.name ?? text.openMerchant}</bdi>
                </Link>
              )}
            </Fact>
          )}
        </dl>
      </PanelBody>
      {assigning && <AssignDialog leadIds={[lead.id]} receivers={page} onClose={() => setAssigning(false)} onDone={() => router.refresh()} />}
    </Panel>
  );
}

const HINTS: Partial<Record<LeadFormField, string>> = { phone: text.phoneHint, score: text.scoreHint, socialLinks: text.socialHint };
const LONG: LeadFormField[] = ["socialLinks", "note"];
const INPUTS: Partial<Record<LeadFormField, { type?: string; inputMode?: "tel" | "email" | "url" | "numeric" }>> = {
  phone: { type: "tel", inputMode: "tel" },
  email: { inputMode: "email" },
  website: { inputMode: "url" },
  score: { inputMode: "numeric" },
  nextFollowUp: { type: "date" },
};
const NO_INDUSTRY = "none";

/** `seen`: the version of the page these values came from. `seenAt`: the one a save must still find. */
type Held = { seen: string; seenAt: string; base: LeadForm; form: LeadForm };

/** The fields. Only the changed ones are sent, and only if nobody else changed one since. */
function LeadDetails({ page: { lead } }: { page: LeadPage }) {
  const id = useId();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const busy = useRef(false);
  const fresh = (): Held => ({ seen: lead.updatedAt, seenAt: lead.updatedAt, base: leadForm(lead), form: leadForm(lead) });
  const [held, setHeld] = useState(fresh);
  const [wrong, setWrong] = useState<string[]>([]);
  const [problem, setProblem] = useState<{ text: string; leadId?: string } | null>(null);
  const isDirty = !isSameForm(held.form, held.base);
  useUnsavedWarning(isDirty);

  // The page came back newer. Another status or owner doesn't touch what is typed here.
  const isNewer = lead.updatedAt !== held.seen;
  const isOurs = isNewer && (lead.updatedAt === held.seenAt || isSameForm(leadForm(lead), held.base));
  if (isNewer && !isDirty) setHeld(fresh());
  else if (isOurs) setHeld({ ...held, seen: lead.updatedAt, seenAt: lead.updatedAt, base: leadForm(lead) });
  const isStale = isNewer && isDirty && !isOurs;

  const set = (field: LeadFormField, value: string) => {
    setHeld((now) => ({ ...now, form: { ...now.form, [field]: value } }));
    setWrong((now) => now.filter((one) => one !== field));
    setProblem(null);
  };
  const showWrong = (fields: string[]) => {
    setWrong(fields);
    const first = LEAD_FORM_FIELDS.find((field) => fields.includes(field));
    if (first) requestAnimationFrame(() => document.getElementById(`${id}-${first}`)?.focus());
    else setProblem({ text: LEAD_ERRORS.invalid });
  };
  const save = () => {
    if (busy.current) return;
    const changes = changesOf(held.form, held.base);
    if ("wrong" in changes) return showWrong(changes.wrong);
    busy.current = true;
    setProblem(null);
    startTransition(async () => {
      const sent = held.form;
      const answer = await saveLeadAction({ leadId: lead.id, seenAt: held.seenAt, ...changes.fields }).catch((): LeadAnswer<{ updatedAt: string }> => ({ ok: false, error: "failed" }));
      busy.current = false;
      if (answer.ok) {
        setHeld((now) => ({ ...now, seenAt: answer.updatedAt, base: sent }));
        toast.success(text.saved);
      } else if (answer.error === "invalid") showWrong(answer.fields ?? []);
      else {
        setProblem({ text: LEAD_ERRORS[answer.error], leadId: answer.leadId });
        if (answer.error === "changed") router.refresh();
      }
    });
  };

  const control = (field: LeadFormField) => {
    const shared = {
      id: `${id}-${field}`,
      "aria-invalid": wrong.includes(field) || undefined,
      "aria-describedby": [wrong.includes(field) && `${id}-${field}-error`, HINTS[field] && `${id}-${field}-hint`].filter(Boolean).join(" ") || undefined,
    };
    if (field === "industry")
      return (
        <Select value={held.form.industry || NO_INDUSTRY} onValueChange={(value) => set("industry", value === NO_INDUSTRY ? "" : value)}>
          <SelectTrigger className="w-full" {...shared}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_INDUSTRY}>{LEADS_COPY.none}</SelectItem>
            {Object.entries(INDUSTRY_LABELS).map(([value, { en }]) => (
              <SelectItem key={value} value={value}>
                {en}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );
    const typed = { ...shared, value: held.form[field], onChange: (event: { target: { value: string } }) => set(field, event.target.value), dir: "auto" as const, autoComplete: "off" };
    return LONG.includes(field) ? <Textarea rows={3} {...typed} /> : <Input {...INPUTS[field]} {...typed} />;
  };

  return (
    <Panel>
      <PanelHeader title={text.details} />
      <PanelBody>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
            {LEAD_FORM_FIELDS.map((field) => (
              <Field key={field} className={LONG.includes(field) ? "gap-1.5 sm:col-span-2" : "gap-1.5"} data-invalid={wrong.includes(field) || undefined}>
                <FieldLabel htmlFor={`${id}-${field}`}>{LEAD_FIELD_LABELS[field]}</FieldLabel>
                {control(field)}
                {HINTS[field] && (
                  <FieldDescription id={`${id}-${field}-hint`} className="text-[13px]">
                    {HINTS[field]}
                  </FieldDescription>
                )}
                <FieldError id={`${id}-${field}-error`}>{wrong.includes(field) ? (LEAD_PROBLEMS[field] ?? LEAD_ERRORS.invalid) : undefined}</FieldError>
              </Field>
            ))}
          </fieldset>
          {(isStale || problem) && (
            <p role="alert" className="mt-4 text-sm text-destructive-foreground">
              {isStale ? text.newer : problem!.text}{" "}
              {!isStale && problem?.leadId && (
                <Link href={`/sales/leads/${problem.leadId}`} className="underline">
                  {text.openOther}
                </Link>
              )}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {isStale ? (
              <Button
                type="button"
                onClick={() => {
                  setHeld(fresh());
                  setWrong([]);
                  setProblem(null);
                }}
              >
                {text.reload}
              </Button>
            ) : (
              <Button type="submit" disabled={pending || !isDirty} aria-busy={pending}>
                {pending ? text.saving : text.save}
              </Button>
            )}
            {isDirty && !isStale && (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => {
                  setHeld((now) => ({ ...now, form: now.base }));
                  setWrong([]);
                  setProblem(null);
                }}
              >
                {text.undo}
              </Button>
            )}
          </div>
        </form>
      </PanelBody>
    </Panel>
  );
}
