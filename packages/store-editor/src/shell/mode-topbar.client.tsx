"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Eye, LoaderCircle, UploadCloud } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { cn } from "@workspace/ui/lib/utils";
import type { EditorLinks } from "../lib/editor-links.lib";
import { editorModes, type EditorMode } from "../lib/editor-modes.lib";
import type { ModePage } from "../state/use-mode-page.client";
import { ModeSwitch } from "./mode-switch.client";

export const TOPBAR_ICON = "size-9 shrink-0 rounded-[11px] text-(--s-muted) hover:bg-(--s-hover) hover:text-(--s-ink) max-md:size-[34px]";

/** An icon button with its name as a tooltip, as in Drag & Drop's top bar. */
export function TopbarAction({ label, onClick, disabled, className, children }: { label: string; onClick?: () => void; disabled?: boolean; className?: string; children: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" className={cn(TOPBAR_ICON, className)} aria-label={label} onClick={onClick} disabled={disabled}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * The top bar of the editors that aren't Drag & Drop (the Code Editor, UI
 * Blocks): back, the store's name, the mode switch, the page's own `tools`,
 * Preview on my store and Publish. The actions come from `useModePage`.
 */
export function ModeTopbar({
  mode,
  storeName,
  links,
  page,
  previewEnabled,
  canPublish,
  onBack,
  tools,
}: {
  mode: EditorMode;
  storeName: string;
  links: EditorLinks;
  page: ModePage;
  previewEnabled: boolean;
  /** Something to publish, and the store can be edited. */
  canPublish: boolean;
  /** Leaving for the Website page; by default it saves first, like a change of mode. */
  onBack?: (href: string) => void;
  tools?: ReactNode;
}) {
  const t = useTranslations("storeEditor");
  return (
    <header className="relative z-30 flex h-14 min-w-0 shrink-0 items-center gap-2 border-b border-(--s-field) bg-(--s-surface) px-2.5 max-md:h-[52px] max-md:gap-1 max-md:px-1.5">
      {links.back && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="ghost" size="icon" className={TOPBAR_ICON} aria-label={t("back")} asChild>
              <a
                href={links.back}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
                  event.preventDefault();
                  if (onBack) onBack(links.back!);
                  else void page.switchMode(links.back!);
                }}
              >
                <ArrowRight className="size-4 ltr:rotate-180" aria-hidden />
              </a>
            </Button>
          </TooltipTrigger>
          <TooltipContent>{t("back")}</TooltipContent>
        </Tooltip>
      )}
      <p className="min-w-0 truncate text-[13px] font-bold text-(--s-ink) max-md:hidden">{storeName}</p>
      <ModeSwitch modes={editorModes(links, mode)} onSwitch={(href) => void page.switchMode(href)} switching={page.switching} labelsFrom="md" className="max-md:[&_a]:px-2 max-md:[&_span]:px-2 md:ms-1.5" />
      <div className="ms-auto flex shrink-0 items-center gap-1.5 max-md:gap-0.5">
        {tools}
        {previewEnabled && (
          <TopbarAction label={t("previewOnStore")} onClick={() => void page.preview.open()} disabled={page.preview.opening}>
            {page.preview.opening ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" /> : <Eye className="size-4" />}
          </TopbarAction>
        )}
        <Button
          size="sm"
          className="h-[38px] rounded-full bg-accent px-4 text-[13px] font-bold text-(--tallaby-teal-900) shadow-(--s-shadow-amber) transition-[background-color,transform] hover:bg-(--s-amber-hover) active:scale-[.97] motion-reduce:active:scale-100 max-md:h-9 max-md:px-3"
          onClick={() => void page.publish()}
          disabled={page.publishing || !canPublish}
        >
          {page.publishing ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <UploadCloud className="max-md:hidden" aria-hidden />}
          <span className="max-sm:hidden">{t(page.isLive ? "publishChanges" : "publish")}</span>
          <span className="sm:hidden">{t("publish")}</span>
        </Button>
      </div>
    </header>
  );
}
