"use client";

import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@workspace/ui/components/field";
import { Label } from "@workspace/ui/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/ui/components/select";
import { Textarea } from "@workspace/ui/components/textarea";
import { atLeast, type CaseKind } from "@workspace/lib/sales";
import type { MovePreview } from "@workspace/lib/sales/server";
import { isolate } from "@/components/admin-ui";
import { AskDialog } from "../../_components/ask-dialog.client";
import { CONFLICTS_COPY as text } from "../../_lib/conflicts.copy";
import { ERRORS } from "../../_lib/sales.copy";
import { monthName } from "../../_lib/sales-form.lib";
import { decideCaseAction, previewCaseAction } from "../conflicts.server";

type Row = { caseId: string; revision: string; kind: CaseKind; merchant: string | null; employee: string | null };
type Props = { row: Row; people: { id: string; name: string }[]; onClose: () => void };
const CREDITS = ["registered", "paying"] as const;
/** Here it isn't always about a record of their own. */
const WORDS = { ...ERRORS, own_account: text.warnings.own };
const failed = () => ({ ok: false as const, error: "failed" as const });

/** Give and Refuse of one case. Each asks first, and says what it does. */
export function DecideCase({ row, canGive, people }: Omit<Props, "onClose"> & { canGive: boolean }) {
  const [open, setOpen] = useState<"give" | "refuse" | null>(null);
  const isLeft = row.kind === "left";
  const close = () => setOpen(null);
  return (
    <>
      {canGive && (
        <Button type="button" size="sm" className="flex-1" onClick={() => setOpen("give")}>
          {isLeft ? text.give.buttonLeft : text.give.button}
        </Button>
      )}
      <Button type="button" size="sm" variant="outline" className="flex-1" onClick={() => setOpen("refuse")}>
        {isLeft ? text.refuse.buttonLeft : text.refuse.button}
      </Button>
      {open === "give" && <GiveDialog row={row} people={people} onClose={close} />}
      {open === "refuse" && <RefuseDialog row={row} onClose={close} />}
    </>
  );
}

/** A reason somebody has to write, with what is wrong with it. */
function useReason(label: string, hint: string) {
  const id = useId();
  const [value, setValue] = useState("");
  const [wrong, setWrong] = useState(false);
  /** What was written, or null: the field then says what is missing and has the focus. */
  const read = () => {
    const written = value.trim();
    // Counted as the server does: an emoji is one.
    if (atLeast(3)(written)) return written;
    setWrong(true);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
    return null;
  };
  const field = (
    <Field className="gap-1.5" data-invalid={wrong || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        id={id}
        dir="auto"
        rows={3}
        maxLength={500}
        value={value}
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? `${id}-error ${id}-hint` : `${id}-hint`}
        onChange={(event) => {
          setValue(event.target.value);
          setWrong(false);
        }}
      />
      <FieldDescription id={`${id}-hint`} className="text-[13px]">
        {hint}
      </FieldDescription>
      <FieldError id={`${id}-error`}>{wrong ? text.reasonShort : null}</FieldError>
    </Field>
  );
  return { read, field };
}

function RefuseDialog({ row, onClose }: Omit<Props, "people">) {
  const isLeft = row.kind === "left";
  const reason = useReason(text.reason, row.kind === "request" ? text.reasonRead : text.reasonHint);
  const run = async () => {
    const written = reason.read();
    if (!written) return "";
    const answer = await decideCaseAction({ caseId: row.caseId, revision: row.revision, give: false, reason: written }).catch(failed);
    if (!answer.ok) return WORDS[answer.error];
    toast.success(isLeft ? text.refuse.doneLeft : text.refuse.done);
    return null;
  };
  const merchant = row.merchant ? isolate(row.merchant) : "this merchant";
  return (
    <AskDialog
      open
      onClose={onClose}
      title={isLeft ? text.refuse.titleLeft(merchant) : text.refuse.title(merchant, row.employee ? isolate(row.employee) : "this employee")}
      text={text.refuse.text}
      confirmLabel={isLeft ? text.refuse.buttonLeft : text.refuse.button}
      run={run}
    >
      {reason.field}
    </AskDialog>
  );
}

function GiveDialog({ row, people, onClose }: Props) {
  const id = useId();
  const isLeft = row.kind === "left";
  const [memberId, setMemberId] = useState("");
  const [unchosen, setUnchosen] = useState(false);
  const [chosen, setChosen] = useState({ registered: false, paying: false });
  const [wantsBoth, setWantsBoth] = useState(false);
  const [seen, setSeen] = useState<{ of: string; move: MovePreview | null; error: string | null } | null>(null);
  const reason = useReason(text.reason, text.reasonHint);
  const double = useReason(text.give.double, text.give.doubleHint);
  const asks = !isLeft || memberId !== "";

  useEffect(() => {
    if (!asks) return;
    let current = true;
    void previewCaseAction({ caseId: row.caseId, ...(memberId && { memberId }) })
      .catch(failed)
      .then((answer) => {
        if (current) setSeen({ of: memberId, move: answer.ok ? answer.move : null, error: answer.ok ? null : WORDS[answer.error] });
      });
    return () => {
      current = false;
    };
  }, [asks, memberId, row.caseId]);

  // Of the person chosen now, not of the one before.
  const now = seen?.of === memberId ? seen : null;
  const move = now?.move ?? null;
  const refusal = now?.error ?? (move?.refused ? WORDS[move.refused] : null);
  const credit = { registered: chosen.registered && !move?.registered.refused, paying: chosen.paying && !move?.paying.refused };
  const rewardsTwice = move !== null && CREDITS.some((kind) => credit[kind] && move[kind].rewardsTwice);
  const approves = rewardsTwice || (wantsBoth && move?.needsApproval === true);
  const nothingLeft = move !== null && move.isTheirs && !move.needsApproval && CREDITS.every((kind) => move[kind].refused);

  const run = async () => {
    if (!asks) {
      setUnchosen(true);
      document.getElementById(`${id}-to`)?.focus();
      return "";
    }
    if (!now) return text.give.checking;
    if (!move || refusal) return refusal ?? ERRORS.failed;
    if (nothingLeft) return text.give.nothingLeft;
    if (move.isTheirs && !credit.registered && !credit.paying && !approves) return text.give.pickCredit;
    // The double reward last: its field is above, and the last one that is wrong has the focus.
    const written = reason.read();
    const both = approves ? double.read() : null;
    if (!written || (approves && !both)) return "";
    const answer = await decideCaseAction({
      caseId: row.caseId,
      revision: row.revision,
      give: true,
      ...(isLeft && { memberId }),
      credit,
      ...(both && { doubleReward: { reason: both } }),
      reason: written,
    }).catch(failed);
    if (!answer.ok) return WORDS[answer.error];
    toast.success(text.give.done);
    return null;
  };

  return (
    <AskDialog open onClose={onClose} title={text.give.title(isolate(row.merchant ?? ""), isLeft || !row.employee ? null : isolate(row.employee))} text={text.give.text} confirmLabel={text.give.button} about={[memberId, credit.registered, credit.paying, approves].join()} run={run}>
      {isLeft && (
        <Field className="gap-1.5" data-invalid={unchosen || undefined}>
          <FieldLabel htmlFor={`${id}-to`}>{text.give.to}</FieldLabel>
          <Select
            value={memberId}
            onValueChange={(chosenId) => {
              setMemberId(chosenId);
              setUnchosen(false);
            }}
          >
            <SelectTrigger id={`${id}-to`} className="w-full" aria-invalid={unchosen || undefined} aria-describedby={unchosen ? `${id}-to-error` : undefined}>
              <SelectValue placeholder={text.give.choose} />
            </SelectTrigger>
            <SelectContent>
              {people.map((person) => (
                <SelectItem key={person.id} value={person.id}>
                  <bdi>{person.name}</bdi>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError id={`${id}-to-error`}>{unchosen ? text.give.chooseFirst : null}</FieldError>
        </Field>
      )}
      <div role="status" className="space-y-1 text-sm font-medium empty:hidden">
        {asks && !now && <p>{text.give.checking}</p>}
        {refusal && <p className="text-destructive-foreground">{refusal}</p>}
        {move && !refusal && (
          <>
            {move.isTheirs && <p className="text-accent-ink">{nothingLeft ? text.give.nothingLeft : text.give.theirs}</p>}
            <p className={move.partnerEarns ? "text-accent-ink" : "font-normal text-muted-foreground"}>{move.partnerEarns ? text.give.partner : text.give.noPartner}</p>
          </>
        )}
      </div>
      {move && !refusal && (
        <>
          <fieldset className="min-w-0 space-y-2.5">
            <legend className="mb-1 text-sm font-medium">{text.give.credits}</legend>
            <p className="text-[13px] text-muted-foreground">{text.give.creditsHint}</p>
            {CREDITS.map((kind) => {
              const { refused: why, month } = move[kind];
              const note = why ? ERRORS[why] : month && text.give.month(monthName(month));
              return (
                <div key={kind} className="flex items-start gap-2.5">
                  <Checkbox
                    id={`${id}-${kind}`}
                    className="mt-0.5"
                    disabled={why !== null}
                    checked={credit[kind]}
                    aria-describedby={note ? `${id}-${kind}-note` : undefined}
                    onCheckedChange={(checked) => setChosen((before) => ({ ...before, [kind]: checked === true }))}
                  />
                  <div className="min-w-0 space-y-1">
                    <Label htmlFor={`${id}-${kind}`}>{text.give[kind]}</Label>
                    {note && (
                      <p id={`${id}-${kind}-note`} className="text-[13px] text-muted-foreground">
                        {note}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </fieldset>
          {move.needsApproval && (
            <div className="space-y-2.5">
              <p id={`${id}-unpaid`} className="text-sm font-medium text-accent-ink">
                {text.give.unpaid}
              </p>
              <div className="flex items-start gap-2.5">
                <Checkbox id={`${id}-both`} className="mt-0.5" checked={approves} disabled={rewardsTwice} aria-describedby={`${id}-unpaid`} onCheckedChange={(checked) => setWantsBoth(checked === true)} />
                <Label htmlFor={`${id}-both`} className="leading-5">{text.give.both}</Label>
              </div>
            </div>
          )}
          {approves && double.field}
          {reason.field}
        </>
      )}
    </AskDialog>
  );
}
