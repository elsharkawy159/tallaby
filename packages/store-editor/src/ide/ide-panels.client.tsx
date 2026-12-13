"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CircleAlert, CircleCheck, CloudCheck, GitCompareArrows, LoaderCircle, Sparkles, X } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import type { CodeIssueView } from "../adapter.types";
import type { CursorPosition } from "./ide-editor.client";
import { KindMark } from "./ide-files.client";
import { isDirty, type IdeBuffer } from "./ide-sync.lib";
import { useIssueText } from "./ide-text.client";
import { baseName } from "./site-tree.lib";

/** The open files. A name two tabs share is followed by its folder. */
export function IdeTabs({ buffers, activeId, onSelect, onClose, end }: { buffers: readonly IdeBuffer[]; activeId: string | null; onSelect: (id: string) => void; onClose: (id: string) => void; end?: ReactNode }) {
  const t = useTranslations("storeEditor.ide.tabs");
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rail.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeId]);
  const names = buffers.map((b) => baseName(b.path));
  return (
    <div className="flex h-10 shrink-0 border-b border-(--s-field) bg-(--s-tint)">
      <div ref={rail} role="tablist" aria-label={t("label")} className="ide-tabs flex min-w-0 flex-1 overflow-x-auto">
        {buffers.map((buffer, index) => {
          const name = names[index]!;
          const active = buffer.id === activeId;
          const dirty = isDirty(buffer);
          const shared = names.filter((other) => other === name).length > 1;
          const folder = buffer.path.split("/").at(-2);
          return (
            <div
              key={buffer.id}
              onMouseDown={(event) => event.button === 1 && event.preventDefault()}
              onAuxClick={(event) => event.button === 1 && onClose(buffer.id)}
              className={cn(
                "group/tab relative flex shrink-0 items-center border-e border-(--s-field) pe-1.5",
                active ? "bg-(--s-surface) before:absolute before:inset-x-0 before:top-0 before:h-[2px] before:bg-(--s-primary)" : "hover:bg-(--s-fill)",
              )}
            >
              <button
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active || activeId === null ? 0 : -1}
                title={buffer.path}
                onClick={() => onSelect(buffer.id)}
                onKeyDown={(event) => {
                  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
                  const forward = (event.key === "ArrowRight") === (document.documentElement.dir !== "rtl");
                  const next = buffers[(index + (forward ? 1 : -1) + buffers.length) % buffers.length]!;
                  onSelect(next.id);
                  (event.currentTarget.parentElement?.parentElement?.children[buffers.indexOf(next)]?.querySelector('[role="tab"]') as HTMLElement | null)?.focus();
                }}
                className="flex h-full items-center gap-1 ps-2.5 pe-1"
              >
                <KindMark kind={buffer.kind} />
                <span className={cn("ide-name text-[12.5px] whitespace-nowrap", active ? "text-(--s-ink)" : "text-(--s-muted)")}>{name}</span>
                {shared && <span className="ide-name text-[11px] text-(--s-faint)">{folder}</span>}
                {buffer.theirs && <CircleAlert className="ms-1 size-3.5 text-accent-ink" aria-label={t("changed")} />}
                {!buffer.theirs && buffer.issues.length > 0 && <span aria-hidden className="ms-1 size-[7px] rounded-full bg-destructive" />}
              </button>
              <button
                type="button"
                tabIndex={active ? 0 : -1}
                aria-label={t("close", { name })}
                title={dirty ? t("unsaved") : undefined}
                onClick={() => onClose(buffer.id)}
                className="group/close relative grid size-6 place-items-center rounded-md text-(--s-subtle) hover:bg-(--s-hover) hover:text-(--s-ink)"
              >
                {/* Unsaved: a dot, and the cross while the pointer or the focus is there. */}
                {dirty && <span aria-hidden className="size-2 rounded-full bg-accent group-hover/close:hidden group-focus-visible/close:hidden" />}
                <X aria-hidden className={cn("size-3.5", dirty && "hidden group-hover/close:block group-focus-visible/close:block", !dirty && !active && "lg:opacity-0 lg:group-hover/tab:opacity-100")} />
              </button>
            </div>
          );
        })}
      </div>
      {end}
    </div>
  );
}

/** Why the open file can't simply be saved. */
export function ConflictBanner({ gone, onCompare }: { gone: boolean; onCompare: () => void }) {
  const t = useTranslations("storeEditor.ide.conflict");
  return (
    <div role="alert" className="flex shrink-0 items-center gap-3 bg-accent-soft px-3.5 py-1.5 text-xs leading-5 text-accent-ink">
      <p className="min-w-0 flex-1">{t(gone ? "gone" : "banner")}</p>
      <button type="button" onClick={onCompare} className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border border-current/25 px-3 font-semibold hover:bg-current/5">
        <GitCompareArrows className="size-3.5" aria-hidden />
        {t("compare")}
      </button>
    </div>
  );
}

export type Problem = { file: Pick<IdeBuffer, "id" | "path">; issue: CodeIssueView };

/** Every problem of the open files; a click goes to its place. */
/** `onAskAi`: for each problem the AI can fix, what "Ask AI to fix" does (null: no button for it). */
export function ProblemsPanel({ problems, onPick, onClose, onAskAi }: { problems: readonly Problem[]; onPick: (problem: Problem) => void; onClose?: () => void; onAskAi?: (problem: Problem) => (() => void) | null }) {
  const t = useTranslations("storeEditor.ide");
  const issueText = useIssueText();
  return (
    <section aria-label={t("problemsTitle")} className="flex h-full min-h-0 flex-col bg-(--s-surface)">
      {onClose && (
        <div className="flex h-9 shrink-0 items-center justify-between ps-3.5 pe-1.5">
          <h2 className="text-[12.5px] font-bold text-(--s-ink)">{t("problemsTitle")}</h2>
          <button type="button" aria-label={t("phrases.close")} onClick={onClose} className="grid size-7 place-items-center rounded-lg text-(--s-muted) hover:bg-(--s-fill) hover:text-(--s-ink)">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}
      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {problems.length === 0 && (
          <li className="flex items-center gap-2 px-2 py-2 text-[13px] text-(--s-muted)">
            <CircleCheck className="size-4 text-success" aria-hidden />
            {t("noProblems")}
          </li>
        )}
        {problems.map((problem, index) => {
          const { file, issue } = problem;
          const { text, detail, fallback } = issueText(issue);
          const extra = detail ?? fallback;
          const askAi = onAskAi?.(problem) ?? null;
          return (
            <li key={`${file.id}:${index}`} className="flex items-start gap-1">
              <button type="button" onClick={() => onPick(problem)} className="flex min-w-0 flex-1 items-start gap-2 rounded-[10px] px-2 py-1.5 text-start text-[13px] leading-6 hover:bg-(--s-fill)">
                <CircleAlert className="mt-1 size-4 shrink-0 text-destructive" aria-hidden />
                <span className="min-w-0 flex-1 text-(--s-text)">
                  {text} {extra && <bdi className="ide-name text-[12px] break-words text-(--s-subtle)">{extra}</bdi>}
                </span>
                <span className="shrink-0 text-xs leading-6 text-(--s-faint) max-md:hidden">
                  <span className="ide-name">{baseName(file.path)}</span>
                  {issue.line !== undefined && <> {t("problemAt", { line: issue.line, column: issue.column ?? 1 })}</>}
                </span>
              </button>
              {askAi && (
                <button
                  type="button"
                  onClick={askAi}
                  className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-full border border-(--s-field) px-2.5 py-0.5 text-xs font-semibold text-(--s-ink) hover:bg-(--s-fill)"
                >
                  <Sparkles className="size-3.5 text-(--s-primary)" aria-hidden />
                  {t("ai.askFix")}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The save state as a short line. */
export function SaveStatus({ saving, unsaved }: { saving: boolean; unsaved: number }) {
  const t = useTranslations("storeEditor.ide.status");
  return (
    <span role="status" className="inline-flex items-center gap-1.5">
      {saving ? <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : unsaved ? <span aria-hidden className="size-2 rounded-full bg-accent" /> : <CloudCheck className="size-3.5" aria-hidden />}
      {saving ? t("saving") : unsaved ? t("unsaved", { count: unsaved }) : t("saved")}
    </span>
  );
}

/** The line under the editor: saved or not, problems, and where the cursor is. */
export function StatusBar({ saving, unsaved, problems, problemsOpen, onProblems, file, cursor }: { saving: boolean; unsaved: number; problems: number; problemsOpen: boolean; onProblems: () => void; file: IdeBuffer | null; cursor: CursorPosition }) {
  const t = useTranslations("storeEditor.ide.status");
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 bg-(--s-solid) px-3 text-[11.5px] text-(--s-solid-fg)/85">
      <SaveStatus saving={saving} unsaved={unsaved} />
      <button type="button" aria-expanded={problemsOpen} onClick={onProblems} className="inline-flex h-full items-center gap-1.5 px-1 hover:text-(--s-solid-fg)">
        <CircleAlert className={cn("size-3.5", problems > 0 && "text-(--tallaby-amber-600)")} aria-hidden />
        {t("problems", { count: problems })}
      </button>
      {file && (
        <span className="ms-auto flex min-w-0 items-center gap-4">
          <span className="ide-name truncate">{file.path}</span>
          <span className="shrink-0 tabular-nums">{t("position", { line: cursor.line, column: cursor.column })}</span>
          <span className="shrink-0">{file.kind === "json" ? "JSON" : "Liquid"}</span>
        </span>
      )}
    </footer>
  );
}
