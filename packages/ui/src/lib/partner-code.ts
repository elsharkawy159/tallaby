/** What the partner code field of a sign-up shows and sends (ROADMAP.md F-202d). The server decides again by itself. */
export type PartnerCodeAnswer = "known" | "unknown" | "unchecked";
/** As long as every code is. */
const LENGTH = 7;

export type PartnerCodeState = {
  /** Null until they touch the field. */
  typed: string | null;
  /** The working code that brought them, or null: none, not here yet, or it couldn't be loaded. */
  saved: string | null;
  answers: Partial<Record<string, PartnerCodeAnswer>>;
  /** They left the field since they last typed. */
  left: boolean;
  /** The code whose contact box is ticked. */
  yesTo: string | null;
};

export function readPartnerCode({ typed, saved, answers, left, yesTo }: PartnerCodeState) {
  const value = typed ?? saved ?? "";
  const status = !value ? "idle" : value === saved ? "known" : (answers[value] ?? (value.length === LENGTH ? "checking" : left ? "unknown" : "idle"));
  // The box is for partners only. An employee's code always has a 0 or a 1, a partner's never.
  const canContact = status === "known" && !/[01]/.test(value);
  const contact = canContact && yesTo === value;
  return {
    value,
    status,
    canContact,
    contact,
    /**
     * For the server action. `partnerCode: ""` is an emptied field: no partner at all. Only when
     * they saw a saved code: when it couldn't be loaded, typing and erasing isn't a no to it.
     */
    values: { partnerCode: typed === null || (typed === "" && !saved) ? undefined : typed, contactCode: contact ? value : "" },
  } as const;
}
