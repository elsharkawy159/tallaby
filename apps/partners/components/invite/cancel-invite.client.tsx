"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { DAYS_BETWEEN_PARTNER_INVITES } from "@workspace/lib/sales/invites";
import { Dialog, DialogContent, DialogTrigger } from "@workspace/ui/components/dialog";
import { cancelMerchantInvite, cancelTeamInvite, type InviteAnswer } from "@/actions/invites";
import { Button } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";
import { InviteErrorNote, SlowNote, useInviteError, useInviteWindow, useSlow, WindowTitle, type Words } from "./invite-parts.client";

type Props = { inviteId: string; /** Whose row it is, for who can't see the row. */ label: string; /** A WhatsApp message has no link of its own to stop. */ isNote: boolean };

const FAILED: InviteAnswer = { error: "generic" };

function CancelWindow({ inviteId, label, isNote, cancel, body, team }: Props & { cancel: typeof cancelMerchantInvite; /** What cancelling an email does. */ body: string; team?: Words }) {
  const [tInvite, tNote] = [useTranslations("invite.cancel"), useTranslations("invite.cancel.note")];
  const t = (key: "open" | "title" | "keep") => (isNote ? tNote(key) : tInvite(key));
  const tCommon = useTranslations("common");
  const say = useInviteError(team);
  // The row leaves this half of the list, so the focus goes to the list instead of back to its button.
  const list = useRef<HTMLElement>(null);
  const done = useRef(false);
  const keep = useRef<HTMLButtonElement>(null);
  const { open, busy, setBusy, onOpenChange, onAnswer, close } = useInviteWindow();
  const { pending, result, run, reset } = useServerAction(cancel, FAILED, (answer) => {
    onAnswer(answer);
    done.current = answer.error === null || answer.error === "not_open_invite";
    if (answer.error === null) close();
  });
  const slow = useSlow(pending, setBusy);
  const over = !pending && result?.error === "not_open_invite";
  // The button that was pressed is gone.
  useEffect(() => {
    if (over) keep.current?.focus();
  }, [over]);
  const change = (next: boolean) => {
    if (!busy) reset();
    onOpenChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant="mini" size="sm" aria-label={label} onClick={(event) => void (list.current = event.currentTarget.closest<HTMLElement>("[data-list-region]"))}>
          {t("open")}
        </Button>
      </DialogTrigger>
      <DialogContent
        closeLabel={tCommon("close")}
        className="gap-4 sm:max-w-[420px]"
        onCloseAutoFocus={(event) => {
          if (!done.current) return;
          event.preventDefault();
          list.current?.focus({ preventScroll: true });
        }}
      >
        <WindowTitle title={t("title")} body={isNote ? tNote("body") : body} />
        <InviteErrorNote error={pending ? null : result?.error} say={say} />
        <SlowNote slow={slow} />
        <div className="flex flex-wrap gap-2 [&>*]:flex-1">
          {!over && (
            <Button variant="danger" aria-disabled={pending || undefined} aria-busy={pending} onClick={() => !pending && run(inviteId)}>
              {t("open")}
            </Button>
          )}
          <Button ref={keep} variant="outline" aria-disabled={(pending && !slow) || undefined} onClick={() => change(false)}>
            {slow || over ? tCommon("close") : t("keep")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CancelInvite(props: Props) {
  return <CancelWindow {...props} cancel={cancelMerchantInvite} body={useTranslations("invite.cancel")("body", { days: DAYS_BETWEEN_PARTNER_INVITES })} />;
}

/** The same on the team's page, which has words of its own for some answers. */
export function CancelTeamInvite(props: Props) {
  return <CancelWindow {...props} cancel={cancelTeamInvite} body={useTranslations("team.invites")("cancelBody")} team={useTranslations("team.invites.errors")} />;
}
