"use client";

import * as React from "react";
import { readPartnerCode, type PartnerCodeAnswer } from "../lib/partner-code";

/**
 * The optional partner code of the two sign-up forms (tallaby.com and the dashboard, ROADMAP.md F-202d)
 * and the box that lets that partner contact them. Nothing here ever keeps a form from being sent.
 * `saved`: the working code of the link that brought them; it may arrive after the form.
 */
export function usePartnerCode({ saved, savedContact = false, check }: { saved: string | null; savedContact?: boolean; check: (code: string) => Promise<PartnerCodeAnswer> }) {
  /** Null until they touch the field, so a sign-up that never did sends nothing of it. */
  const [typed, setTyped] = React.useState<string | null>(null);
  const [answers, setAnswers] = React.useState<Partial<Record<string, PartnerCodeAnswer>>>({});
  const [open, setOpen] = React.useState(false);
  const [left, setLeft] = React.useState(false);
  /** The code whose box is ticked: another code starts without a yes. */
  const [yesTo, setYesTo] = React.useState<string | null>(savedContact ? saved : null);

  const { value, status, canContact, contact, values } = readPartnerCode({ typed, saved, answers, left, yesTo });
  const toCheck = status === "checking" ? value : null;

  const ask = React.useEffectEvent(check);
  React.useEffect(() => {
    if (!toCheck) return;
    let current = true;
    void ask(toCheck)
      .catch((): PartnerCodeAnswer => "unchecked")
      .then((answer) => {
        if (current) setAnswers((before) => ({ ...before, [toCheck]: answer }));
      });
    return () => {
      current = false;
    };
  }, [toCheck]);

  return {
    value,
    status,
    open,
    openField: () => setOpen(true),
    onChange: (raw: string) => {
      setLeft(false);
      setTyped(raw.trim().toUpperCase().slice(0, 40));
    },
    onBlur: () => setLeft(true),
    canContact,
    contact,
    setContact: (yes: boolean) => setYesTo(yes ? value : null),
    values: () => values,
  };
}

export type PartnerCodeField = ReturnType<typeof usePartnerCode>;
