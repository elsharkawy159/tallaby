"use client";

import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, LoaderCircle, Sparkles, TriangleAlert, Wrench, X } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { cn } from "@workspace/ui/lib/utils";
import type { CodeIssueView } from "../adapter.types";
import { AiChat } from "../ai-chat/ai-chat.client";
import { AiChatEscalateButton } from "../ai-chat/ai-chat-escalate.client";
import { createAiChatStore } from "../ai-chat/ai-chat.store";
import type { AiChatStore } from "../ai-chat/ai-chat.types";
import type { IdeAi, IdeAiMode } from "./ide-adapter.types";
import { IDE_AI_SAVE_ERRORS, acceptAiFile, aiEditStale, aiFileSupported, aiTurnExtra, fixableIssues, ideAiBeforeTurn, ideAiTransport, type IdeAiTurnView } from "./ide-ai.lib";

const SAVE_ERRORS = new Set<string>(IDE_AI_SAVE_ERRORS);
import type { IdeBuffer } from "./ide-sync.lib";
import { useIssueText } from "./ide-text.client";
import type { IdeStore } from "./ide.store";

const IdeCompare = lazy(() => import("./ide-compare.client"));

type Decision = "accepted" | "rejected" | "gone";

/** The panel's state, kept by the editor so it outlives the phone sheet. */
export type IdeAiController = {
  chat: AiChatStore<IdeAiTurnView>;
  mode: Exclude<IdeAiMode, "fix">;
  setMode: (mode: Exclude<IdeAiMode, "fix">) => void;
  /** Sends a fix turn for one problem of the open file. */
  fix: (issue: CodeIssueView) => void;
  decisions: Record<string, Decision>;
  decide: (key: string, decision: Decision) => void;
};

/** Null without `ai` (the host gives it only when the AI is on for this seller): then there is no panel. */
export function useIdeAi(ai: IdeAi | undefined, ide: IdeStore, uiLocale: string): IdeAiController | null {
  const t = useTranslations("storeEditor.ide.ai");
  const issueText = useIssueText();
  const [mode, setModeState] = useState<Exclude<IdeAiMode, "fix">>("change");
  // What the next turn reads (the transport is made once).
  const current = useRef({ mode: mode as IdeAiMode, uiLocale });
  useEffect(() => {
    current.current = { mode, uiLocale };
  }, [mode, uiLocale]);
  const [chat] = useState(() => (ai ? createAiChatStore<IdeAiTurnView>({ transport: ideAiTransport(ai, ide, () => current.current), beforeTurn: ideAiBeforeTurn(ide), onResult: (view) => ({ text: view.reply, creditsUsed: view.creditsUsed, messageId: view.messageId }) }) : null));
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});

  const fix = useCallback(
    (issue: CodeIssueView) => {
      const fileId = ide.getState().tabs.active;
      if (!chat || !fileId) return;
      const { text } = issueText(issue);
      void chat.send(t("fixRequest", { problem: text }), aiTurnExtra({ fileId, mode: "fix", uiLocale: current.current.uiLocale, issue }));
    },
    [chat, ide, issueText, t],
  );
  const decide = useCallback((key: string, decision: Decision) => setDecisions((all) => ({ ...all, [key]: decision })), []);

  return useMemo(() => (chat ? { chat, mode, setMode: setModeState, fix, decisions, decide } : null), [chat, mode, fix, decisions, decide]);
}

/**
 * The Code Editor's AI (ROADMAP F-142p) on the shared `<AiChat>`: change,
 * explain, or fix a problem of the open section's code file. A change comes
 * back as a diff card; Accept puts it in the file (unsaved), Reject drops it.
 */
export function IdeAiPanel({
  controller,
  ide,
  buffer,
  phrases,
  creditsHref,
  header,
}: {
  controller: IdeAiController | null;
  ide: IdeStore;
  /** The open file. */
  buffer: IdeBuffer | null;
  phrases: Record<string, string>;
  creditsHref: string;
  /** Above the modes (the desktop panel's title and close button). */
  header?: ReactNode;
}) {
  const t = useTranslations("storeEditor.ide.ai");
  if (!controller) return null;
  const { chat, mode, setMode, fix, decisions, decide } = controller;
  const supported = aiFileSupported(buffer);
  const problems = supported && buffer ? fixableIssues(buffer.issues) : [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {header}
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 px-3 pb-1">
        <div role="group" aria-label={t("modes.label")} className="inline-flex rounded-full bg-(--s-fill) p-0.5">
          {(["change", "explain"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={cn("rounded-full px-3 py-1 text-xs font-semibold transition-colors", mode === value ? "bg-(--s-surface) text-(--s-ink) shadow-sm" : "text-(--s-muted) hover:text-(--s-ink)")}
            >
              {t(`modes.${value}`)}
            </button>
          ))}
        </div>
        {problems[0] && (
          <button
            type="button"
            onClick={() => fix(problems[0]!)}
            className="inline-flex items-center gap-1 rounded-full border border-(--s-field) px-2.5 py-1 text-xs font-semibold text-destructive hover:bg-(--s-fill)"
          >
            <Wrench className="size-3.5" aria-hidden />
            {t("fixThis")}
          </button>
        )}
      </div>
      {!supported && (
        <p role="status" className="mx-3 mb-1 rounded-xl bg-(--s-fill) px-3 py-2 text-[12.5px] leading-5 text-(--s-muted)">
          {t("notCodeFile")}
        </p>
      )}
      <AiChat
        store={chat}
        creditsHref={creditsHref}
        readOnly={!supported}
        placeholder={t(`placeholder.${mode}`)}
        suggestions={supported && mode === "change" ? [t("suggestions.spacing"), t("suggestions.button")] : []}
        emptyState={
          <div className="flex flex-col gap-1 px-0.5 pt-1">
            <p className="flex items-center gap-1.5 text-[13px] font-semibold text-(--s-ink)">
              <Sparkles className="size-4 text-(--s-primary)" aria-hidden />
              {t("emptyTitle")}
            </p>
            <p className="text-[12.5px] leading-5 text-(--s-muted)">{t("emptyBody")}</p>
          </div>
        }
        errorText={(error) =>
          error === "aiCodeFileOnly" ? t("notCodeFile") : error === "notFound" ? t("notFound") : SAVE_ERRORS.has(error) ? t(`errors.${error as (typeof IDE_AI_SAVE_ERRORS)[number]}`) : null
        }
        renderExtra={(view) => (
          <>
            <IdeAiDiff view={view} ide={ide} phrases={phrases} decision={decisions[diffKey(view)]} onDecide={(d) => decide(diffKey(view), d)} />
            {view.escalate && <AiChatEscalateButton chat={chat} view={view} points={view.escalate.points} />}
          </>
        )}
      />
    </div>
  );
}

const diffKey = (view: IdeAiTurnView) => view.turnId;

/** The proposed change as a diff, with Accept and Reject; a warning first when the file changed since the question. */
export function IdeAiDiff({ view, ide, phrases, decision, onDecide }: { view: IdeAiTurnView; ide: IdeStore; phrases: Record<string, string>; decision: Decision | undefined; onDecide: (decision: Decision) => void }) {
  const t = useTranslations("storeEditor.ide.ai.diff");
  const [confirming, setConfirming] = useState(false);
  if (view.file === null) return null;

  if (decision) {
    return (
      <p role="status" className="flex items-center gap-1.5 text-xs text-(--s-muted)">
        {decision === "accepted" ? <Check className="size-3.5 text-success" aria-hidden /> : <X className="size-3.5" aria-hidden />}
        {t(decision)}
      </p>
    );
  }

  const apply = () => {
    setConfirming(false);
    onDecide(acceptAiFile(ide, view) === "applied" ? "accepted" : "gone");
  };

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-xl border border-(--s-field) bg-(--s-surface)">
      <p className="px-3 pt-2 pb-1.5 text-xs font-bold text-(--s-ink)">{t("title")}</p>
      <div className="h-56 min-h-0 border-y border-(--s-field)">
        <Suspense fallback={<LoaderCircle className="mx-auto mt-10 size-5 animate-spin text-(--s-subtle) motion-reduce:animate-none" aria-label={t("loading")} />}>
          <IdeCompare kind="liquid" newer={view.previousFile} mine={view.file} phrases={phrases} unified />
        </Suspense>
      </div>
      {confirming ? (
        <div role="alert" className="flex flex-col gap-2 px-3 py-2">
          <p className="flex items-start gap-1.5 text-xs leading-5 text-(--s-text)">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />
            {t("stale")}
          </p>
          <div className="flex gap-1.5">
            <Button size="sm" className="h-8 rounded-full px-3 text-xs" onClick={apply}>
              {t("replace")}
            </Button>
            <Button size="sm" variant="ghost" className="h-8 rounded-full px-3 text-xs" onClick={() => setConfirming(false)}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex gap-1.5 px-3 py-2">
          <Button size="sm" className="h-8 rounded-full px-3 text-xs" onClick={() => (aiEditStale(ide, view) ? setConfirming(true) : apply())}>
            <Check aria-hidden />
            {t("accept")}
          </Button>
          <Button size="sm" variant="outline" className="h-8 rounded-full px-3 text-xs" onClick={() => onDecide("rejected")}>
            {t("reject")}
          </Button>
        </div>
      )}
    </div>
  );
}
