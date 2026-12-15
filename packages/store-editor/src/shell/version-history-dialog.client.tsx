"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoaderCircle, RotateCcw } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { cn } from "@workspace/ui/lib/utils";
import type { EditorAdapter } from "../adapter.types";
import type { StoreRevisionRow } from "../editor.dto";

type Revisions = NonNullable<EditorAdapter["revisions"]>;
type ListState = { status: "loading" } | { status: "error" } | { status: "ready"; rows: StoreRevisionRow[] };

/**
 * Version history (F-147f): the store's latest published versions, newest
 * first, with the live one marked. Restore copies a version into the DRAFTS
 * after a confirmation (the live site changes only on Publish, rule 12); the
 * host's restore bumps every draft version, so another open tab sees a
 * conflict, and `onRestored` reloads this editor with the restored drafts.
 * `beforeRestore` saves pending edits first, so autosave can't write over them.
 */
export function VersionHistoryDialog({
  open,
  onOpenChange,
  revisions,
  readOnly,
  beforeRestore,
  onRestored,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  revisions: Revisions;
  readOnly: boolean;
  beforeRestore: () => Promise<unknown>;
  onRestored: () => void;
}) {
  const t = useTranslations("storeEditor.history");
  const tErrors = useTranslations("storeEditor.errors");
  const format = useFormatter();
  const [list, setList] = useState<ListState>({ status: "loading" });
  const [confirming, setConfirming] = useState<StoreRevisionRow | null>(null);
  const [restoring, setRestoring] = useState(false);

  // The latest host methods, so a host that rebuilds its adapter doesn't reload the list while it's open.
  const revisionsRef = useRef(revisions);
  useEffect(() => {
    revisionsRef.current = revisions;
  }, [revisions]);

  const load = useCallback(async () => {
    setList({ status: "loading" });
    try {
      const result = await revisionsRef.current.list();
      setList(result.success ? { status: "ready", rows: result.data } : { status: "error" });
    } catch {
      setList({ status: "error" });
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setConfirming(null);
    void load();
  }, [open, load]);

  const restore = async (row: StoreRevisionRow) => {
    setRestoring(true);
    try {
      await beforeRestore();
      const result = await revisions.restore(row.id);
      if (!result.success) {
        toast.error(tErrors(result.error));
        setRestoring(false);
        return;
      }
      toast.success(t("restored", { number: row.revisionNumber }));
      // Stays busy until the editor reloads with the restored drafts.
      onRestored();
    } catch {
      toast.error(tErrors("generic"));
      setRestoring(false);
    }
  };

  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!restoring) onOpenChange(next);
      }}
    >
      <DialogContent className="gap-3 sm:max-w-md" showCloseButton={!restoring} closeLabel={t("close")}>
        {confirming ? (
          <>
            <DialogHeader>
              <DialogTitle>{t("confirmTitle", { number: confirming.revisionNumber })}</DialogTitle>
              <DialogDescription>{t("confirmBody")}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirming(null)} disabled={restoring}>
                {t("cancel")}
              </Button>
              <Button onClick={() => void restore(confirming)} disabled={restoring}>
                {restoring ? <LoaderCircle className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />}
                {restoring ? t("restoring") : t("restore")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{t("title")}</DialogTitle>
              <DialogDescription>{t("description")}</DialogDescription>
            </DialogHeader>
            {list.status === "loading" && (
              <p role="status" className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
                {t("loading")}
              </p>
            )}
            {list.status === "error" && (
              <div role="alert" className="flex items-center justify-between gap-3 py-4 text-sm">
                <span>{t("loadFailed")}</span>
                <Button size="sm" variant="outline" onClick={() => void load()}>
                  {t("retry")}
                </Button>
              </div>
            )}
            {list.status === "ready" &&
              (list.rows.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">{t("empty")}</p>
              ) : (
                <ul className="-mx-2" aria-label={t("title")}>
                  {list.rows.map((row) => (
                    <li key={row.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-(--s-hover)">
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-full border font-montserrat text-xs font-bold",
                          row.isLive ? "border-(--s-primary) bg-(--s-primary) text-(--s-solid-fg)" : "border-(--s-field) text-(--s-muted)",
                        )}
                      >
                        {row.revisionNumber}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 text-sm font-semibold">
                          {t("version", { number: row.revisionNumber })}
                          {row.isLive && (
                            <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-bold text-success">{t("live")}</span>
                          )}
                        </span>
                        <time dateTime={row.createdAt} className="block text-xs text-muted-foreground">
                          {when(row.createdAt)}
                        </time>
                      </span>
                      {!readOnly && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="shrink-0"
                          aria-label={t("restoreVersion", { number: row.revisionNumber })}
                          onClick={() => setConfirming(row)}
                        >
                          <RotateCcw aria-hidden />
                          {t("restore")}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              ))}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
