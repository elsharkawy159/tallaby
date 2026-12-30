"use client";

import { Suspense, lazy, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import { MAX_BLOCK_NAME_LENGTH } from "@workspace/lib/store-sites/blocks";
import { CODE_FILTER_NAMES, CODE_MOTION_ATTR, CODE_TL_ATTRS, LIQUID_OBJECT_FIELDS, STORE_ELEMENT_TYPES, storeElementArgs } from "@workspace/store-sections/code-vocabulary";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { cn } from "@workspace/ui/lib/utils";
import { ROOT_OBJECTS } from "./completion.lib";
import { MENUS, keysOf, keysText, type CommandId } from "./ide-commands.lib";
import { canKeepMine, type IdeBuffer } from "./ide-sync.lib";
import { isMac, ltr } from "./ide-text.client";
import { baseName } from "./site-tree.lib";

// CodeMirror's compare view loads only when two versions meet.
const IdeCompare = lazy(() => import("./ide-compare.client"));

export type ConfirmRequest = { title: string; body: string; confirm: string; destructive?: boolean; run: () => void };

/** One question with one answer that does something. */
export function ConfirmDialog({ request, onClose }: { request: ConfirmRequest | null; onClose: () => void }) {
  const t = useTranslations("storeEditor.ide.dialogs");
  return (
    <AlertDialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && (
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{request.title}</AlertDialogTitle>
            <AlertDialogDescription>{request.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={request.run} className={cn(request.destructive && "bg-destructive text-white hover:bg-destructive/90")}>
              {request.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  );
}

/** Closing or leaving with unsaved text: save, drop it, or stay. */
export function UnsavedDialog({ title, body, save, discard, stay, onSave, onDiscard, onClose }: { title: string; body: string; save: string; discard: string; stay: string; onSave: () => void; onDiscard: () => void; onClose: () => void }) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{body}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{stay}</AlertDialogCancel>
          <Button variant="outline" onClick={onDiscard}>
            {discard}
          </Button>
          <AlertDialogAction onClick={onSave}>{save}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Asks for a name: a new one for something that has one, or (`texts`) the name something is saved under. */
export function RenameDialog({ name, texts, onRename, onClose }: { name: string; texts?: { title: string; hint: string; confirm: string }; onRename: (name: string) => void; onClose: () => void }) {
  const t = useTranslations("storeEditor.ide.dialogs");
  const [value, setValue] = useState(name);
  const clean = value.trim();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent {...(!texts && { "aria-describedby": undefined })} className="sm:max-w-sm">
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            if (clean) onRename(clean);
          }}
        >
          <DialogHeader>
            <DialogTitle>{texts?.title ?? t("rename.title")}</DialogTitle>
            {texts && <DialogDescription>{texts.hint}</DialogDescription>}
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="ide-rename">{t("rename.label")}</Label>
            <Input id="ide-rename" dir="auto" autoFocus value={value} maxLength={MAX_BLOCK_NAME_LENGTH} onChange={(e) => setValue(e.target.value)} onFocus={(e) => e.target.select()} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!clean || (!texts && clean === name)}>
              {texts?.confirm ?? t("rename.confirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The file changed elsewhere while it has unsaved text here: both versions, and the seller picks one. */
export function CompareDialog({ buffer, phrases, busy, onAnswer, onClose }: { buffer: IdeBuffer; phrases: Record<string, string>; busy: boolean; onAnswer: (answer: "mine" | "theirs") => void; onClose: () => void }) {
  const t = useTranslations("storeEditor.ide");
  const theirs = buffer.theirs?.state === "changed" ? buffer.theirs.file : null;
  const mineWins = canKeepMine(buffer);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[min(86dvh,760px)] w-[min(1100px,96vw)] max-w-none flex-col gap-3 sm:max-w-none">
        <DialogHeader>
          <DialogTitle>{t("conflict.title", { name: ltr(baseName(buffer.path)) })}</DialogTitle>
          <DialogDescription>{t(!theirs ? "conflict.gone" : mineWins ? "conflict.body" : "conflict.otherKind")}</DialogDescription>
        </DialogHeader>
        {theirs && (
          <div dir="ltr" className="grid grid-cols-2 gap-2 text-xs font-semibold text-(--s-muted) max-md:hidden">
            <span dir="auto">{t("conflict.newer")}</span>
            <span dir="auto">{t("conflict.mine")}</span>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-(--s-field)">
          <Suspense fallback={<LoaderCircle className="m-auto mt-16 size-5 animate-spin text-(--s-subtle) motion-reduce:animate-none" aria-label={t("loading")} />}>
            <IdeCompare kind={theirs?.kind ?? buffer.kind} newer={theirs?.text ?? ""} mine={buffer.text} phrases={phrases} />
          </Suspense>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            {t("conflict.later")}
          </Button>
          <Button variant={mineWins ? "outline" : "default"} disabled={busy} onClick={() => onAnswer("theirs")}>
            {t(theirs ? "conflict.takeNewer" : "conflict.close")}
          </Button>
          {mineWins && (
            <Button disabled={busy} onClick={() => onAnswer("mine")}>
              {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {t("conflict.keepMine")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const KEYS = [
  ["save", ["Mod", "S"]],
  ["saveAll", ["Mod", "Shift", "S"]],
  ["quickOpen", ["Mod", "P"]],
  ["search", ["Mod", "Shift", "F"]],
  ["find", ["Mod", "F"]],
  ["suggest", ["Ctrl", "Space"]],
  ["comment", ["Mod", "/"]],
] as const;

export function Keys({ keys }: { keys: readonly string[] }) {
  const mac = isMac();
  return (
    <span dir="ltr" className="flex shrink-0 gap-1">
      {keys.map((key) => (
        <kbd key={key} className="rounded-md border border-(--s-line) bg-(--s-surface) px-1.5 font-montserrat text-[10.5px] leading-5 font-semibold whitespace-nowrap text-(--s-text)">
          {key === "Mod" ? (mac ? "⌘" : "Ctrl") : key}
        </kbd>
      ))}
    </span>
  );
}

function HelpList({ title, rows }: { title: string; rows: { name: string; text: string; more?: string }[] }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-[13px] font-bold text-(--s-ink)">{title}</h3>
      <dl className="space-y-1">
        {rows.map((row) => (
          <div key={row.name} className="grid grid-cols-[minmax(0,11rem)_1fr] gap-x-3 rounded-[10px] bg-(--s-tint) px-3 py-2 max-sm:grid-cols-1">
            <dt className="text-start">
              <code className="ide-name text-[12px] font-semibold break-all text-(--s-ink)">{row.name}</code>
            </dt>
            <dd className="text-xs leading-5 text-(--s-muted)">
              {row.text}
              {row.more && <code className="ide-name mt-0.5 block text-start text-[11px] leading-5 text-(--s-subtle)">{row.more}</code>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** What a menu or a dialog holds, made only while it is on the screen: a closed one costs nothing while the seller types. */
export const WhenOpen = ({ draw }: { draw: () => ReactNode }): ReactNode => draw();

/**
 * Shortcuts, then what the code can read and do, each in plain words. The names
 * come from the engine. `full`: every shortcut of the computer's editor.
 */
export function HelpDialog({ open, onOpenChange, full = false }: { open: boolean; onOpenChange: (open: boolean) => void; full?: boolean }): ReactNode {
  const t = useTranslations("storeEditor.ide.helpPanel");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[86dvh] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("intro")}</DialogDescription>
        </DialogHeader>
        <Help full={full} />
      </DialogContent>
    </Dialog>
  );
}

function Help({ full }: { full: boolean }) {
  const t = useTranslations("storeEditor.ide.helpPanel");
  const w = useTranslations("storeEditor.ide.workbench");
  const mac = isMac();
  const shortcuts = full
    ? [
        ...[...new Set(MENUS.flatMap((menu) => menu.items.filter((id): id is CommandId => id !== "-")))].flatMap((id) => {
          const keys = keysOf(id, mac);
          return keys ? [{ id, text: w(`commands.${id}`), keys: [keysText(keys, mac)] }] : [];
        }),
        { id: "suggest", text: t("keys.suggest"), keys: ["Ctrl+Space"] },
      ]
    : KEYS.map(([id, keys]) => ({ id, text: t(`keys.${id}`), keys }));
  return (
    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pe-1">
      <section className="space-y-1.5">
        <h3 className="text-[13px] font-bold text-(--s-ink)">{t("shortcuts")}</h3>
        <ul className="grid gap-1 sm:grid-cols-2">
          {shortcuts.map(({ id, text, keys }) => (
            <li key={id} className="flex items-center justify-between gap-3 rounded-[10px] bg-(--s-tint) px-3 py-2 text-xs text-(--s-muted)">
              {text}
              <Keys keys={keys} />
            </li>
          ))}
        </ul>
      </section>
      <HelpList title={t("objects")} rows={ROOT_OBJECTS.map((name) => ({ name, text: t(`object.${name}`), more: LIQUID_OBJECT_FIELDS[name].join("  ") }))} />
      <HelpList title={t("filters")} rows={CODE_FILTER_NAMES.map((name) => ({ name, text: t(`filter.${name}`) }))} />
      <HelpList title={t("elements")} rows={STORE_ELEMENT_TYPES.map((name) => ({ name, text: t(`element.${name}`), more: Object.keys(storeElementArgs(name)).join("  ") }))} />
      <HelpList title={t("attributes")} rows={[...CODE_TL_ATTRS, CODE_MOTION_ATTR].map((name) => ({ name, text: t(`attribute.${name}`) }))} />
    </div>
  );
}
