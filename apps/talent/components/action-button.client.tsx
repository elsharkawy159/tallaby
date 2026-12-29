"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { ActionErrorNote } from "@/components/action-error.client";
import { Button } from "@/components/ui";
import type { ActionResult } from "@/lib/own-action.types";
import { useServerAction } from "@/lib/use-server-action.client";

type Props = Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className"> & {
  /** The change, already bound to what it changes. The page refreshes by itself. */
  action: () => Promise<ActionResult>;
  done: string;
  /** Asked first, when the change can't be taken back. */
  confirm?: { title: string; body: string; submit: string; danger?: boolean };
  /** The button's words and icon. */
  children: React.ReactNode;
};

/** One change behind one button. Its answer is a toast, or a line in the question. */
export function ActionButton({ action, done, confirm, children, ...button }: Props) {
  const t = useTranslations("common");
  const tErrors = useTranslations("errors");
  const [open, setOpen] = useState(false);
  const { pending, result, run, reset } = useServerAction(action, { error: "generic" }, (answer) => {
    if (!answer.error) {
      setOpen(false);
      toast.success(done);
    } else if (!confirm) toast.error(tErrors(answer.error));
  });
  const ask = () => {
    reset();
    setOpen(true);
  };
  return (
    <>
      <Button {...button} disabled={pending} aria-busy={pending} onClick={confirm ? ask : () => run()}>
        {children}
      </Button>
      {confirm && (
        <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
          <DialogContent closeLabel={t("close")} className="flex flex-col gap-4 sm:max-w-[420px]">
            <DialogHeader>
              <DialogTitle className="text-(length:--s-fs-head) font-bold text-(--s-ink)">{confirm.title}</DialogTitle>
              <DialogDescription className="text-[13px] leading-[1.7]">{confirm.body}</DialogDescription>
            </DialogHeader>
            <ActionErrorNote result={result} client />
            <DialogFooter>
              <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button variant={confirm.danger ? "danger" : "amber"} disabled={pending} aria-busy={pending} onClick={() => run()}>
                {confirm.submit}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
