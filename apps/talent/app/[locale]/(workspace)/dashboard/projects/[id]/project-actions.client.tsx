"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { PROJECT_NOTE_MAX, PROJECT_NOTE_MIN, projectMoves, TALENT_MAX_FILES, type ProjectStatus } from "@workspace/lib/freelancers";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { moveProject } from "@/actions/deals";
import { ActionButton } from "@/components/action-button.client";
import { ActionErrorNote } from "@/components/action-error.client";
import { FilesField } from "@/components/file-picker.client";
import { Button, Field, TextArea } from "@/components/ui";
import type { Side } from "@/lib/side.lib";
import { useFiles } from "@/lib/use-files.client";
import { useServerAction } from "@/lib/use-server-action.client";

/** The next steps of one side. The server allows only the same ones. */
export function ProjectActions({ id, side, status, name }: { id: string; side: Side; status: ProjectStatus; name: string }) {
  const t = useTranslations("deals.moves");
  const moves = projectMoves(side, status);
  if (moves.length === 0) return null;
  const step = (to: ProjectStatus) => moveProject.bind(null, id, { to, note: "", fileIds: [] });
  return (
    <div className="flex flex-wrap gap-2">
      {moves.includes("in_progress") && (
        <ActionButton variant="solid" size="sm" action={step("in_progress")} done={t("in_progress.done")}>
          {t("in_progress.button")}
        </ActionButton>
      )}
      {moves.includes("completed") && (
        <ActionButton variant="solid" size="sm" action={step("completed")} done={t("completed.done")} confirm={{ title: t("completed.title"), body: t("completed.body"), submit: t("completed.confirm") }}>
          {t("completed.button")}
        </ActionButton>
      )}
      {moves.includes("delivered") && <NoteStep id={id} to="delivered" variant="solid" />}
      {moves.includes("revision_requested") && <NoteStep id={id} to="revision_requested" variant="mini" />}
      {moves.includes("cancelled") && (
        <ActionButton variant="mini" size="sm" action={step("cancelled")} done={t("cancelled.done")} confirm={{ title: t("cancelled.title"), body: t("cancelled.body", { name }), submit: t("cancelled.confirm"), danger: true }}>
          {t("cancelled.button")}
        </ActionButton>
      )}
    </div>
  );
}

/** A delivery, or what to change: both are words and files. */
function NoteStep({ id, to, variant }: { id: string; to: "delivered" | "revision_requested"; variant: "solid" | "mini" }) {
  const t = useTranslations("deals.moves");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant={variant} size="sm" onClick={() => setOpen(true)}>
        {t(`${to}.button`)}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent closeLabel={tCommon("close")} className="flex max-h-[92dvh] flex-col gap-4 overflow-y-auto sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle className="text-(length:--s-fs-head) font-bold text-(--s-ink)">{t(`${to}.title`)}</DialogTitle>
            <DialogDescription className="text-[13px] leading-[1.7]">{t(`${to}.body`)}</DialogDescription>
          </DialogHeader>
          <NoteForm id={id} to={to} onDone={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function NoteForm({ id, to, onDone }: { id: string; to: "delivered" | "revision_requested"; onDone: () => void }) {
  const t = useTranslations("deals.moves");
  const tCommon = useTranslations("common");
  const field = useId();
  const [note, setNote] = useState("");
  const files = useFiles([], TALENT_MAX_FILES);
  const { pending, result, run } = useServerAction(moveProject, { error: "generic" }, (answer) => {
    if (answer.error) return;
    toast.success(t(`${to}.done`));
    onDone();
  });
  const ready = note.trim().length >= PROJECT_NOTE_MIN || (to === "delivered" && !note.trim() && files.ids.length > 0);
  return (
    <form
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready && !pending && !files.uploading) run(id, { to, note, fileIds: files.ids });
      }}
      className="flex flex-col gap-4"
    >
      <Field label={t(`${to}.note`)} htmlFor={field}>
        <TextArea id={field} name="note" dir="auto" rows={5} value={note} maxLength={PROJECT_NOTE_MAX} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <FilesField files={files} />
      <ActionErrorNote client result={result} />
      <DialogFooter>
        <Button variant="outline" disabled={pending} onClick={onDone}>
          {tCommon("cancel")}
        </Button>
        <Button type="submit" disabled={!ready || pending || files.uploading} aria-busy={pending}>
          {t(`${to}.confirm`)}
        </Button>
      </DialogFooter>
    </form>
  );
}
