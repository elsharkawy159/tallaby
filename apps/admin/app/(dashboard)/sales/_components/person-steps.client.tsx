"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@workspace/ui/components/field";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { Switch } from "@workspace/ui/components/switch";
import { Textarea } from "@workspace/ui/components/textarea";
import { atLeast } from "@workspace/lib/sales";
import { isolate } from "@/components/admin-ui";
import { atDay } from "../_lib/form-errors.lib";
import type { PersonPage } from "../_lib/sales-pages.server";
import { refusalOf } from "../_lib/sales-form.lib";
import { COPY, ERRORS, PROBLEMS } from "../_lib/sales.copy";
import { personStepAction, sendInvitationAction, type DaysChange, type PersonStep } from "../sales.server";
import { AskDialog } from "./ask-dialog.client";
import { CreditChange } from "./credit-change.client";

const text = COPY.actions;
type Step = PersonStep["step"] | "send";
type Fields = { day: string; never: boolean; reason: string };

/** Send the invitation, pause, resume, end, correct, bring back, invite again: each says what it does before it does it. */
export function PersonSteps({ page, today, waiting }: { page: PersonPage; today: string; waiting: boolean }) {
  const { person, revision } = page;
  const [step, setStep] = useState<Step | null>(null);
  const [fields, setFields] = useState<Fields>({ day: today, never: false, reason: "" });
  const [wrong, setWrong] = useState<{ field: "day" | "reason"; text: string } | null>(null);
  const name = isolate(person.name);
  // Not started yet: ending means no day counts, and the server decides the day.
  const notStarted = person.joinedOn > today;

  const open = (next: Step) => {
    setWrong(null);
    setFields({ day: next === "correct" && person.endedOn ? person.endedOn : today, never: false, reason: "" });
    setStep(next);
  };
  const edit = (patch: Partial<Fields>) => {
    setFields((now) => ({ ...now, ...patch }));
    setWrong(null);
  };
  const fail = (field: "day" | "reason", message: string) => {
    setWrong({ field, text: message });
    requestAnimationFrame(() => document.getElementById(`step-${field}`)?.focus());
    return "";
  };

  const run = async (): Promise<string | null> => {
    if (!step) return null;
    setWrong(null);
    let input: PersonStep | null = null;
    if (step === "end") {
      if (!notStarted && !fields.day) return fail("day", PROBLEMS.day);
      input = notStarted ? { step } : { step, endedOn: fields.day };
    } else if (step === "correct") {
      if (!fields.never && !fields.day) return fail("day", PROBLEMS.day);
      if (!atLeast(3)(fields.reason.trim())) return fail("reason", text.correct.reasonShort);
      input = { step, reason: fields.reason.trim(), ...(fields.never ? { neverStarted: true } : { endedOn: fields.day }) };
    } else if (step === "back") {
      if (!fields.day) return fail("day", PROBLEMS.day);
      input = { step, joinedOn: fields.day };
    } else if (step !== "send") input = { step };

    const answer = await (input ? personStepAction({ memberId: person.id, revision, ...input }) : sendInvitationAction({ memberId: person.id, revision })).catch(() => ({ ok: false as const, error: "failed" as const }));
    if (!answer.ok) {
      if (atDay(answer.error, asksDay)) return fail("day", ERRORS[answer.error]);
      return refusalOf(answer).error;
    }
    toast.success(text[step].done);
    return null;
  };

  const buttons: Step[] =
    person.status === "ended"
      ? ["correct", "back"]
      : [...(!page.hasLogin && !page.loginDeleted ? (["send"] as const) : []), ...(page.loginDeleted ? (["invite"] as const) : []), person.status === "paused" ? "resume" : "pause", "end"];
  const copy = step && text[step];
  const askTitle = !copy ? "" : typeof copy.title === "function" ? copy.title(name) : copy.title;
  const askText = !step
    ? ""
    : step === "invite" || step === "send"
      ? text[step].text(isolate(person.email))
      : step === "end"
        ? `${notStarted ? `${text.end.neverStarted} ` : ""}${text.end.text}${page.teamSize > 0 ? text.end.team(page.teamSize) : ""}`
        : text[step].text;
  const dayLabel = step === "back" ? text.back.field : step === "correct" ? text.correct.right : text.end.field;
  const asksDay = step === "back" || (step === "correct" && !fields.never) || (step === "end" && !notStarted);
  const daysChange = (): DaysChange | null => {
    if (asksDay && !fields.day) return null;
    if (step === "end") return notStarted ? { step } : { step, endedOn: fields.day };
    if (step === "correct") return fields.never ? { step, neverStarted: true } : { step, endedOn: fields.day };
    return step === "back" ? { step, joinedOn: fields.day } : null;
  };
  const change = daysChange();

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {/* By place: after a step the focus stays on the button that takes its place. */}
        {buttons.map((one, place) => (
          <Button key={place} type="button" size="sm" variant="outline" disabled={waiting} aria-describedby={waiting ? "steps-wait" : undefined} onClick={() => open(one)}>
            {text[one].button}
          </Button>
        ))}
      </div>
      {waiting && (
        <p id="steps-wait" className="text-[13px] text-muted-foreground">
          {COPY.person.saveFirst}
        </p>
      )}
      <AskDialog
        open={step !== null}
        onClose={() => setStep(null)}
        title={askTitle}
        text={askText}
        confirmLabel={copy?.button ?? ""}
        destructive={step === "end"}
        run={run}
      >
        {step === "correct" && (
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="step-never">{text.correct.never}</Label>
              <p className="text-[13px] text-muted-foreground">{text.correct.neverText}</p>
            </div>
            <Switch id="step-never" checked={fields.never} onCheckedChange={(never) => edit({ never })} />
          </div>
        )}
        {asksDay && (
          <Field className="gap-1.5" data-invalid={wrong?.field === "day" || undefined}>
            <FieldLabel htmlFor="step-day">{dayLabel}</FieldLabel>
            <Input
              id="step-day"
              type="date"
              value={fields.day}
              max={step === "back" ? undefined : today}
              aria-invalid={wrong?.field === "day" || undefined}
              aria-describedby={wrong?.field === "day" ? "step-day-error" : undefined}
              onChange={(event) => edit({ day: event.target.value })}
            />
            <FieldError id="step-day-error">{wrong?.field === "day" ? wrong.text : null}</FieldError>
          </Field>
        )}
        {/* Unchanged, there is nothing to say yet. */}
        {change && !(step === "correct" && !fields.never && fields.day === person.endedOn) && <CreditChange memberId={person.id} revision={revision} change={change} />}
        {step === "correct" && (
          <Field className="gap-1.5" data-invalid={wrong?.field === "reason" || undefined}>
            <FieldLabel htmlFor="step-reason">{text.correct.reason}</FieldLabel>
            <Textarea
              id="step-reason"
              dir="auto"
              rows={3}
              maxLength={500}
              value={fields.reason}
              aria-invalid={wrong?.field === "reason" || undefined}
              aria-describedby={wrong?.field === "reason" ? "step-reason-error step-reason-hint" : "step-reason-hint"}
              onChange={(event) => edit({ reason: event.target.value })}
            />
            <FieldDescription id="step-reason-hint" className="text-[13px]">
              {text.correct.reasonHint}
            </FieldDescription>
            <FieldError id="step-reason-error">{wrong?.field === "reason" ? wrong.text : null}</FieldError>
          </Field>
        )}
      </AskDialog>
    </div>
  );
}
