"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { ActionErrorNote } from "@/components/action-error.client";
import { Button, IconButton } from "@/components/ui";
import type { ActionResult } from "@/lib/own-action.types";
import { useServerAction } from "@/lib/use-server-action.client";

type Props = {
  id: string;
  /** Names the thing for screen readers. */
  name: string;
  remove: (id: string) => Promise<ActionResult>;
  text: { title: string; body: string; confirm: string; done: string };
};

/** The bin on a service or a work, with its question. The list refreshes by itself. */
export function ConfirmDelete({ id, name, remove, text }: Props) {
  const t = useTranslations("common");
  const [open, setOpen] = useState(false);
  const { pending, result, run } = useServerAction(remove, { error: "generic" }, (answer) => {
    if (answer.error) return;
    setOpen(false);
    toast.success(text.done);
  });
  return (
    <>
      <IconButton aria-label={`${t("delete")}: ${name}`} onClick={() => setOpen(true)} className="hover:text-destructive">
        <Trash2 aria-hidden />
      </IconButton>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent closeLabel={t("close")} className="flex flex-col gap-4 sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="text-(length:--s-fs-head) font-bold text-(--s-ink)">{text.title}</DialogTitle>
            <DialogDescription className="text-[13px] leading-[1.7]">{text.body}</DialogDescription>
          </DialogHeader>
          <ActionErrorNote error={result?.error} />
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button variant="danger" disabled={pending} aria-busy={pending} onClick={() => run(id)}>
              {text.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
