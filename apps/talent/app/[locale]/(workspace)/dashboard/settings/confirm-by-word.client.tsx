"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { ActionErrorNote } from "@/components/action-error.client";
import { Button, TextInput } from "@/components/ui";
import type { ActionResult } from "@/lib/own-action.types";
import { useServerAction } from "@/lib/use-server-action.client";

/** Typing the word is the confirmation: this can't be undone. */
export function ConfirmByWord({ what, action }: { what: "delete" | "stopHiring"; action: () => Promise<ActionResult> }) {
  const t = useTranslations(`settings.${what}`);
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const { pending, result, run } = useServerAction(action, { error: "generic" });
  const word = t("word");
  const body = t("confirmBody", { word });
  const confirmed = typed.trim().toLowerCase() === word;

  return (
    <div>
      <Button variant="outline" className="border-destructive/40 text-destructive hover:border-destructive" onClick={() => setOpen(true)}>
        {t("submit")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          setOpen(next);
          setTyped("");
        }}
      >
        <DialogContent closeLabel={tCommon("close")} className="sm:max-w-[440px]">
          <form
            method="post"
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (confirmed) run();
            }}
          >
            <DialogHeader>
              <DialogTitle className="text-(length:--s-fs-head) font-bold text-(--s-ink)">{t("confirmTitle")}</DialogTitle>
              <DialogDescription className="text-[13px] leading-[1.7]">{body}</DialogDescription>
            </DialogHeader>
            <TextInput autoFocus autoComplete="off" autoCapitalize="none" aria-label={body} value={typed} onChange={(event) => setTyped(event.target.value)} />
            <ActionErrorNote result={result} />
            <DialogFooter>
              <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" variant="danger" disabled={!confirmed || pending} aria-busy={pending}>
                {t("confirm")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
