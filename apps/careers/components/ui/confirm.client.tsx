"use client";

import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@workspace/ui/components/alert-dialog";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "./button";

/** Asks before something that can't be taken back. It stays open, with `error`, until the work is done. */
export function Confirm({ trigger, title, body, action, danger = true, pending, error, onConfirm }: { trigger: React.ReactNode; title: string; body: string; action: string; danger?: boolean; pending: boolean; error?: React.ReactNode; onConfirm: (close: () => void) => void }) {
  const t = useTranslations("common");
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent className="rounded-(--s-r-dialog) border-(--s-line) bg-(--s-surface)">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-(--s-ink)">{title}</AlertDialogTitle>
          <AlertDialogDescription className="leading-[1.8]">{body}</AlertDialogDescription>
        </AlertDialogHeader>
        {error}
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline">{t("cancel")}</Button>
          </AlertDialogCancel>
          <Button variant={danger ? "danger" : "solid"} disabled={pending} onClick={() => onConfirm(() => setOpen(false))}>
            {action}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
