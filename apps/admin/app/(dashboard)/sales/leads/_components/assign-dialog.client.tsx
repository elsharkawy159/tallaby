"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AskDialog } from "../../_components/ask-dialog.client";
import { LEAD_ERRORS, LEADS_COPY } from "../../_lib/leads.copy";
import type { Receivers } from "../_lib/leads-pages.server";
import { assignLeadsAction } from "../leads.server";
import { namesOf, NOBODY, receiverOf, ReceiverChoice, type Receiving } from "./receivers.client";

const text = LEADS_COPY.assign;

/** Gives chosen leads to somebody else. Mounted only while it is open, so every time starts empty. */
export function AssignDialog({ leadIds, receivers, onClose, onDone }: { leadIds: string[]; receivers: Receivers; onClose: () => void; onDone: () => void }) {
  const [value, setValue] = useState<Receiving>(NOBODY);
  const run = async () => {
    const choice = receiverOf(value);
    if ("missing" in choice) return choice.missing;
    const answer = await assignLeadsAction({ leadIds, to: choice.to });
    if (!answer.ok) return answer.assigneeIds ? text.notActive(namesOf(answer.assigneeIds, receivers)) : LEAD_ERRORS[answer.error];
    toast.success(text.done(answer));
    onDone();
    return null;
  };
  return (
    <AskDialog open onClose={onClose} title={text.title(leadIds.length)} text={text.text} confirmLabel={text.confirm} run={run}>
      <ReceiverChoice value={value} onChange={setValue} receivers={receivers} shared={leadIds.length > 1} />
    </AskDialog>
  );
}
