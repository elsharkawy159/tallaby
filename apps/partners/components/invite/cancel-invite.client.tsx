"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogTrigger } from "@workspace/ui/components/dialog";
import { cancelMerchantInvite, cancelTeamInvite, type InviteAnswer } from "@/actions/invites";
import { Button } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";
import { InviteErrorNote, useInviteError, WindowTitle, type Words } from "./invite-parts.client";

type Props = { inviteId: string; /** Whose row it is, for who can't see the row. */ label: string; /** A WhatsApp message has no link of its own to stop. */ isNote: boolean };

const FAILED: InviteAnswer = { error: "generic" };

function CancelWindow({ inviteId, label, isNote, cancel, team }: Props & { cancel: typeof cancelMerchantInvite; team?: Words }) {
  const t = useTranslations("invite.cancel");
  const tCommon = useTranslations("common");
  const say = useInviteError(team);
  const [open, setOpen] = useState(false);
  // The row leaves this half of the list, so the focus goes to the list instead of back to its button.
  const list = useRef<HTMLElement>(null);
  const done = useRef(false);
  const { pending, result, run, reset } = useServerAction(cancel, FAILED, ({ error }) => {
    if (error !== null) return;
    done.current = true;
    setOpen(false);
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        reset();
        setOpen(next);
      }}
    >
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
        <WindowTitle title={t("title")} body={t(isNote ? "noteBody" : "body")} />
        <InviteErrorNote error={pending ? null : result?.error} say={say} />
        <div className="flex flex-wrap gap-2 [&>*]:flex-1">
          <Button variant="danger" disabled={pending} aria-busy={pending} onClick={() => run(inviteId)}>
            {t("open")}
          </Button>
          <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>
            {t("keep")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export const CancelInvite = (props: Props) => <CancelWindow {...props} cancel={cancelMerchantInvite} />;

/** The same on the team's page, which has words of its own for some answers. */
export function CancelTeamInvite(props: Props) {
  return <CancelWindow {...props} cancel={cancelTeamInvite} team={useTranslations("team.invites.errors")} />;
}
