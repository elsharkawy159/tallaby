"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, SlidersHorizontal, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "zustand";
import { cn } from "@workspace/ui/lib/utils";
import { useEditorAdapter } from "../adapter.client";
import type { EditorCommands } from "../lib/editor-commands.lib";
import { agentChatOf } from "../lib/editor-agent-chat.lib";
import { phoneBarInfo, runOnSection } from "../lib/phone-bar.lib";
import type { EditorStore } from "../state/editor.store";

/**
 * The dark bar above the phone tab bar while something is selected and the
 * inspector sheet is closed (Claude Design "Seller Editor v3 (Mobile)"; F-147h).
 * It names the section that was tapped and gives big labelled buttons, no
 * hover and no drag: Edit (the inspector sheet), Ask AI, and for a page
 * section Move up, Move down, Hide and Delete, which act on the whole
 * section even when one of its elements was tapped. "Add section below"
 * (`onAddBelow`) opens Add › Sections for a page section, and what is added
 * there lands right after it.
 */
export function PhoneActionBar({
  store,
  commands,
  uiLocale,
  readOnly,
  onEdit,
  onAddBelow,
}: {
  store: EditorStore;
  commands: EditorCommands;
  uiLocale: string;
  readOnly: boolean;
  onEdit: () => void;
  /** Opens the Add sheet; absent when this editor cannot add sections. */
  onAddBelow?: () => void;
}) {
  const t = useTranslations("storeEditor.phoneBar");
  const agent = useEditorAdapter().agent;
  // Plain strings, numbers and booleans, so typing or dragging elsewhere does not re-render this bar.
  const title = useStore(store, (s) => phoneBarInfo(s, uiLocale)?.title ?? "");
  const detail = useStore(store, (s) => phoneBarInfo(s, uiLocale)?.detail ?? "");
  const sectionId = useStore(store, (s) => phoneBarInfo(s, uiLocale)?.section?.id ?? null);
  const index = useStore(store, (s) => phoneBarInfo(s, uiLocale)?.section?.index ?? 0);
  const count = useStore(store, (s) => phoneBarInfo(s, uiLocale)?.section?.count ?? 0);
  const hidden = useStore(store, (s) => phoneBarInfo(s, uiLocale)?.section?.hidden ?? false);
  const structure = !readOnly && sectionId !== null;
  const askAi = Boolean(agent) && !readOnly;

  const onSection = (run: () => void) => runOnSection(store, run);

  return (
    <div
      role="toolbar"
      aria-label={t("label", { name: title })}
      className="fixed inset-x-2.5 bottom-[calc(72px+env(safe-area-inset-bottom))] z-41 flex flex-col gap-1 rounded-[20px] bg-(--tallaby-teal-900) p-1.5 shadow-(--s-shadow-bar) md:bottom-4"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 flex-1 px-2.5 pt-1 leading-tight">
          <span className="block truncate text-[13px] font-bold text-white">{title}</span>
          {detail && <span className="block truncate text-[11px] font-medium text-(--tallaby-teal-300)">{t("tapped", { name: detail })}</span>}
        </span>
        {structure && onAddBelow && (
          <button
            type="button"
            title={t("addBelowLabel")}
            onClick={() => onSection(onAddBelow)}
            className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-white/12 px-3 text-[12px] font-bold text-white active:bg-white/20"
          >
            <Plus className="size-4" aria-hidden />
            {t("addBelow")}
          </button>
        )}
      </div>
      <div className="flex items-stretch gap-1">
        <Tool label={t("edit")} onClick={onEdit} primary>
          <SlidersHorizontal className="size-[19px]" aria-hidden />
        </Tool>
        {askAi && (
          <Tool
            label={t("ai")}
            ariaLabel={t("aiLabel")}
            onClick={() => {
              agentChatOf(store).setOpen(true);
              onEdit();
            }}
          >
            <Sparkles className="size-[19px]" aria-hidden />
          </Tool>
        )}
        {structure && (
          <>
            <Tool label={t("up")} ariaLabel={t("upLabel")} disabled={index === 0} onClick={() => onSection(() => commands.move(-1))}>
              <ArrowUp className="size-[19px]" aria-hidden />
            </Tool>
            <Tool label={t("down")} ariaLabel={t("downLabel")} disabled={index >= count - 1} onClick={() => onSection(() => commands.move(1))}>
              <ArrowDown className="size-[19px]" aria-hidden />
            </Tool>
            <Tool label={t(hidden ? "show" : "hide")} ariaLabel={t(hidden ? "showLabel" : "hideLabel")} pressed={hidden} onClick={() => onSection(() => commands.toggleHidden())}>
              {hidden ? <EyeOff className="size-[19px]" aria-hidden /> : <Eye className="size-[19px]" aria-hidden />}
            </Tool>
            <Tool label={t("delete")} ariaLabel={t("deleteLabel")} onClick={() => onSection(() => {
              const before = store.getState().past.at(-1);
              commands.remove();
              // Deleting a whole section from one tap: say so, with Undo right there.
              if (store.getState().past.at(-1) !== before) toast(t("deleted"), { id: "phone-delete", action: { label: t("undo"), onClick: () => store.getState().undo() } });
            })}>
              <Trash2 className="size-[19px]" aria-hidden />
            </Tool>
          </>
        )}
      </div>
    </div>
  );
}

function Tool({
  label,
  ariaLabel,
  onClick,
  disabled,
  pressed,
  primary,
  children,
}: {
  label: string;
  ariaLabel?: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  primary?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-[54px] min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[14px] px-0.5 text-[11px] font-bold text-white transition-colors active:bg-white/12 disabled:opacity-35",
        primary && "bg-accent text-(--tallaby-teal-900) active:bg-(--s-amber-hover)",
      )}
    >
      {children}
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}
