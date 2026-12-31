"use client";

import * as React from "react";

type Check = "known" | "unknown" | "unchecked";
const LENGTH = 7;

/**
 * The optional partner code of the two sign-up forms (tallaby.com and the dashboard, ROADMAP.md F-202d)
 * and the box that lets that partner contact them. Nothing here ever keeps a form from being sent.
 * `saved`: the working code of the link that brought them; it may arrive after the form.
 */
export function usePartnerCode({ saved, savedContact = false, check }: { saved: string | null; savedContact?: boolean; check: (code: string) => Promise<Check> }) {
  /** Null until they touch the field, so a sign-up that never did sends nothing of it. */
  const [typed, setTyped] = React.useState<string | null>(null);
  const [answers, setAnswers] = React.useState<Partial<Record<string, Check>>>({});
  const [open, setOpen] = React.useState(false);
  const [left, setLeft] = React.useState(false);
  /** The code whose box is ticked: another code starts without a yes. */
  const [yesTo, setYesTo] = React.useState<string | null>(savedContact ? saved : null);

  const value = typed ?? saved ?? "";
  const known = value !== "" && value === saved;
  const status = !value ? "idle" : known ? "known" : (answers[value] ?? (value.length === LENGTH ? "checking" : left ? "unknown" : "idle"));
  const toCheck = status === "checking" ? value : null;

  const ask = React.useEffectEvent(check);
  React.useEffect(() => {
    if (!toCheck) return;
    let current = true;
    void ask(toCheck)
      .catch((): Check => "unchecked")
      .then((answer) => {
        if (current) setAnswers((before) => ({ ...before, [toCheck]: answer }));
      });
    return () => {
      current = false;
    };
  }, [toCheck]);

  const contact = status === "known" && yesTo === value;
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
    contact,
    setContact: (yes: boolean) => setYesTo(yes ? value : null),
    /** For the server action. `partnerCode: ""` is an emptied field: no partner at all. */
    values: () => ({ partnerCode: typed === null || (typed === "" && !saved) ? undefined : typed, contactCode: contact ? value : "" }),
  };
}

export type PartnerCodeField = ReturnType<typeof usePartnerCode>;
