"use client";

import { useId, useState } from "react";
import { Ban, EllipsisVertical, Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { CHAT_REPORT_MAX, CHAT_REPORT_MIN } from "@workspace/lib/freelancers";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { blockChat, reportChat } from "@/actions/chat";
import { ActionErrorNote } from "@/components/action-error.client";
import { Button, Field, IconButton, TextArea } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";

/** Block or report the other person. `onChange` runs after a block, so the page can say so. */
export function ChatMenu({ conversationId, name, blocked, onChange }: { conversationId: string; name: string; blocked: boolean; onChange: () => void }) {
  const t = useTranslations("chat");
  const tCommon = useTranslations("common");
  const reasonId = useId();
  const [asking, setAsking] = useState<"block" | "report" | null>(null);
  const [reason, setReason] = useState("");
  const finish = (done: string) => {
    setAsking(null);
    setReason("");
    toast.success(done);
  };
  const block = useServerAction(blockChat, { error: "generic" }, (answer, _id, next) => {
    if (answer.error) return next ? undefined : void toast.error(t("tryAgain"));
    finish(t(next ? "blockedToast" : "unblockedToast"));
    onChange();
  });
  const report = useServerAction(reportChat, { error: "generic" }, (answer) => {
    if (!answer.error) finish(t("reportedToast"));
  });
  const { pending, result } = asking === "report" ? report : block;
  const ask = (what: "block" | "report") => {
    (what === "block" ? block : report).reset();
    setAsking(what);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton aria-label={t("more")} className="size-11">
            <EllipsisVertical />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="z-[60]">
          <DropdownMenuItem className="min-h-11" onSelect={() => (blocked ? block.run(conversationId, false) : ask("block"))}>
            <Ban aria-hidden />
            {t(blocked ? "unblock" : "block")}
          </DropdownMenuItem>
          <DropdownMenuItem className="min-h-11" onSelect={() => ask("report")}>
            <Flag aria-hidden />
            {t("report")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={asking !== null} onOpenChange={(open) => !open && !pending && setAsking(null)}>
        <DialogContent closeLabel={tCommon("close")} className="flex flex-col gap-4 sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="text-(length:--s-fs-head) font-bold text-(--s-ink)">{t(asking === "report" ? "reportTitle" : "blockTitle", { name })}</DialogTitle>
            <DialogDescription className="text-[13px] leading-[1.7]">{t(asking === "report" ? "reportBody" : "blockBody")}</DialogDescription>
          </DialogHeader>
          {asking === "report" && (
            <Field label={t("reason")} htmlFor={reasonId}>
              <TextArea id={reasonId} value={reason} maxLength={CHAT_REPORT_MAX} onChange={(event) => setReason(event.target.value)} />
            </Field>
          )}
          <ActionErrorNote client result={result} />
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setAsking(null)}>
              {tCommon("cancel")}
            </Button>
            <Button
              variant="danger"
              disabled={pending || (asking === "report" && reason.trim().length < CHAT_REPORT_MIN)}
              aria-busy={pending}
              onClick={() => (asking === "report" ? report.run(conversationId, reason) : block.run(conversationId, true))}
            >
              {t(asking === "report" ? "reportSubmit" : "blockSubmit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
