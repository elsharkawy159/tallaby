"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { AtSign, Check, ChevronDown, LoaderCircle, Sparkles, X } from "lucide-react";
import { useStore } from "zustand";
import type { SiteLocale } from "@workspace/store-sections";
import { SECTION_OP_REJECT_CODES } from "@workspace/store-sections/agent";
import { cn } from "@workspace/ui/lib/utils";
import { useEditorAdapter, useEditorLinks } from "../adapter.client";
import { AiChat } from "../ai-chat/ai-chat.client";
import { AiChatEscalateButton } from "../ai-chat/ai-chat-escalate.client";
import { AiPhotoCard } from "../ai-chat/ai-photo-card.client";
import { useCodePreview } from "../code/code-preview.client";
import { mentionOf, type AgentMention } from "../lib/editor-agent.lib";
import { agentChatOf, placeAgentPhoto, type AgentHost, type AgentSidebarView } from "../lib/editor-agent-chat.lib";
import { getInstance, refOf } from "../lib/editor-selection.lib";
import { nameOf } from "../panels/pages-panel.client";
import type { EditorStore } from "../state/editor.store";

const REJECT_CODES = new Set<string>(SECTION_OP_REJECT_CODES);
const ERROR_KEYS = new Set([
  "aiNoCredits",
  "aiDailyLimit",
  "rateLimited",
  "aiUnavailable",
  "aiFailed",
  "readOnly",
  "invalidInput",
  "invalidContent",
  "notFound",
]);

/** The chat's error text key (`storeEditor.agent.errors`): the host's error codes, anything else is the generic message. */
export const agentErrorKey = (error: string) => (ERROR_KEYS.has(error) ? error : "generic");
/** The reject reason's text key (`rejects.*`). */
export const agentRejectKey = (code: string) => (REJECT_CODES.has(code) ? code : "other");

/**
 * The editor's AI assistant at the foot of the right sidebar (ROADMAP F-83c,
 * F-101g/j, F-142x), on the shared streaming `<AiChat>`: the reply is written
 * as it streams, with its step line, Stop (or Esc) and Undo. The chip names
 * the selected section (never one element), and the turn targets it; with
 * nothing selected it targets the page. Hidden when the host has no agent,
 * and for a read-only editor.
 */
export function AgentDock({ store, uiLocale, storeId, readOnly = false }: { store: EditorStore; uiLocale: string; storeId: string; readOnly?: boolean }) {
  const agent = useEditorAdapter().agent;
  if (!agent || readOnly) return null;
  return <AgentDockBody store={store} uiLocale={uiLocale} storeId={storeId} agent={agent} />;
}

function AgentDockBody({ store, uiLocale, storeId, agent }: { store: EditorStore; uiLocale: string; storeId: string; agent: AgentHost }) {
  const t = useTranslations("storeEditor.agent");
  const tLayers = useTranslations("storeEditor.layers");
  const dock = agentChatOf(store);
  const { open, dismissed } = useStore(dock.ui);
  const pending = useStore(dock.chat.store, (s) => s.pending);
  const selection = useStore(store, (s) => s.selection);
  const pages = useStore(store, (s) => s.pages);
  const activePageId = useStore(store, (s) => s.activePageId);
  const header = useStore(store, (s) => s.header);
  const footer = useStore(store, (s) => s.footer);
  const contentLocale = useStore(store, (s) => s.locale);
  // Re-renders `<AiChat>` when the newest undo step changes, so a reply's Undo shows only while it is still the latest.
  useStore(store, (s) => s.past.at(-1));
  const preview = useCodePreview();
  const creditsHref = useEditorLinks(storeId).aiCredits;
  const panel = useRef<HTMLDivElement>(null);

  const page = pages.find((p) => p.id === activePageId) ?? pages[0];
  const instance = selection && page ? getInstance({ content: page.content, header, footer }, refOf(selection)) : null;
  const contexts = { page: page ? nameOf(page.name, uiLocale) || page.slug : "", header: tLayers("header"), footer: tLayers("footer") };
  const mention = mentionOf(selection, instance, uiLocale, contexts);
  const shown = mention && mention.key !== dismissed ? mention : null;
  const ui: SiteLocale = uiLocale === "en" ? "en" : "ar";

  // What the next turn reads: the host's agent, the chip's section and the canvas's preview engine.
  const runner = preview?.runner;
  const previewTarget = preview?.target;
  useEffect(() => {
    dock.setContext({ agent, uiLocale: ui, mention: shown, preview: runner && previewTarget ? { runner, target: previewTarget } : null });
  }, [dock, agent, ui, shown, runner, previewTarget]);

  // A new section brings its mention back.
  useEffect(() => {
    if (dismissed && mention && mention.key !== dismissed) dock.dismiss(null);
  }, [dock, dismissed, mention?.key]);

  const focusInput = () => requestAnimationFrame(() => panel.current?.querySelector("textarea")?.focus());

  // "Edit website with AI" (F-146g): the editor opens with the chat open and its message box focused.
  const openOnStart = agent.openOnStart === true;
  useEffect(() => {
    if (openOnStart && dock.openOnStart()) focusInput();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focusInput reads only the panel ref
  }, [dock, openOnStart]);

  return (
    <div className="shrink-0 border-t border-(--s-line-soft) p-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] lg:pb-2.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          dock.setOpen(!open);
          if (!open) focusInput();
        }}
        className="flex h-10 w-full items-center gap-2 rounded-[14px] border-[1.5px] border-(--s-field) px-2.5 text-start text-[12.5px] text-(--s-muted)"
      >
        <Sparkles className="size-[17px] text-(--tallaby-amber-700)" aria-hidden />
        <span className="flex-1 truncate">{t("title")}</span>
        {pending && !open && <LoaderCircle className="size-3.5 animate-spin text-(--s-subtle) motion-reduce:animate-none" aria-label={t("thinking")} />}
        <ChevronDown className={cn("size-3.5 text-(--s-subtle) transition-transform", !open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        // The chat fills this column: its messages scroll, its composer (with its own bottom padding) stays at the foot.
        <div ref={panel} className="-mx-2.5 -mb-[calc(0.625rem+env(safe-area-inset-bottom))] flex max-h-[min(55dvh,460px)] flex-col pt-1 lg:-mb-2.5">
          <AiChat
            store={dock.chat}
            creditsHref={creditsHref ?? ""}
            placeholder={shown ? t("placeholderMention", { name: shown.label }) : t("placeholder")}
            emptyState={
              <AgentSuggestions
                mention={shown}
                contentLocale={contentLocale}
                onPick={(text) => {
                  dock.chat.setDraft(text);
                  focusInput();
                }}
              />
            }
            errorText={(error) => t(`errors.${agentErrorKey(error)}`)}
            renderExtra={(view) => (
              <>
                <AgentReplyExtra view={view} />
                {view.turn.photos && agent.photos && (
                  <AiPhotoCard
                    card={view.turn.photos}
                    onPlace={(slot, choice) => placeAgentPhoto(store, agent.photos!, view.turn.photos!, slot, choice, runner && previewTarget ? { runner, target: previewTarget } : null)}
                  />
                )}
                {view.turn.escalate && <AiChatEscalateButton chat={dock.chat} view={view} points={view.turn.escalate.points} />}
              </>
            )}
            composerSlot={shown ? <MentionChip mention={shown} onRemove={() => dock.dismiss(shown.key)} /> : <p className="truncate text-[11px] text-(--s-subtle)">{t("hint")}</p>}
          />
        </div>
      )}
    </div>
  );
}

function MentionChip({ mention, onRemove }: { mention: AgentMention; onRemove: () => void }) {
  const t = useTranslations("storeEditor.agent");
  return (
    <span
      className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-md bg-primary/10 py-0.5 ps-1.5 pe-0.5 text-xs text-primary"
      title={t("mentionTitle", { name: mention.label, context: mention.context })}
    >
      <AtSign className="size-3 shrink-0" aria-hidden />
      <span className="truncate font-medium">{mention.label}</span>
      {mention.context && mention.context !== mention.label && <span className="truncate opacity-70">· {mention.context}</span>}
      <button
        type="button"
        aria-label={t("removeMention")}
        onClick={onRemove}
        className="grid size-4 shrink-0 place-items-center rounded hover:bg-primary/15 max-lg:size-6"
      >
        <X className="size-3" aria-hidden />
      </button>
    </span>
  );
}

/** Starting points for an empty chat: about the selected section, or new sections for the page. */
export function AgentSuggestions({ mention, contentLocale, onPick }: { mention: AgentMention | null; contentLocale: SiteLocale; onPick: (text: string) => void }) {
  const t = useTranslations("storeEditor.agent");
  const keys = mention
    ? (["bigger", mention.kind === "code" ? "addButton" : "toCode", contentLocale === "en" ? "translateAr" : "translateEn"] as const)
    : (["faq", "sizeGuide", "comparison"] as const);
  return (
    <div className="px-0.5">
      <p className="mb-1.5 text-[12.5px] font-semibold text-(--s-ink)">{t("emptyTitle")}</p>
      <ul aria-label={t("suggestionsLabel")} className="flex flex-wrap gap-1.5">
        {keys.map((key) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => onPick(t(`suggestions.${key}`))}
              className="rounded-full border border-(--s-line) bg-(--s-surface) px-2.5 py-1 text-xs text-(--s-muted) transition-colors hover:border-(--s-primary) hover:text-(--s-ink) max-lg:py-1.5"
            >
              {t(`suggestions.${key}`)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Under a finished reply: one ✓ line per change applied, the skipped ones, and why nothing changed. */
export function AgentReplyExtra({ view }: { view: AgentSidebarView }) {
  const t = useTranslations("storeEditor.agent");
  const applied = view.outcome?.applied ?? [];
  const stale = view.outcome?.stale ?? false;
  const rejected = view.turn.rejected.map((r) => r.code);
  if (!applied.length && !rejected.length && !stale) return null;
  return (
    <div className="flex flex-col gap-1">
      {applied.length > 0 && (
        <ul className="space-y-0.5">
          {applied.map((line, i) => (
            <li key={i} className="flex items-start gap-1.5 text-xs text-(--s-muted)">
              <Check className="mt-0.5 size-3 shrink-0 text-emerald-600" aria-hidden />
              <span className="min-w-0 break-words">{line}</span>
            </li>
          ))}
        </ul>
      )}
      {rejected.length > 0 && (
        <ul className="space-y-0.5">
          {[...new Set(rejected.map(agentRejectKey))].map((key) => (
            <li key={key} className="text-xs text-(--s-subtle)">
              {t("skipped", { reason: t(`rejects.${key}`) })}
            </li>
          ))}
        </ul>
      )}
      {stale && <p className="text-xs text-(--s-subtle)">{t("stale")}</p>}
      {!stale && applied.length === 0 && rejected.length > 0 && <p className="text-xs text-(--s-subtle)">{t("nothingApplied")}</p>}
    </div>
  );
}
