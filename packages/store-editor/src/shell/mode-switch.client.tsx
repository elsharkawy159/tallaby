"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Braces, LoaderCircle, MousePointer2, PenLine, Sparkles, SquareStack } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import type { EditorModeLink } from "../lib/editor-modes.lib";

export const MODE_ICONS = { ai: Sparkles, manual: PenLine, dragDrop: MousePointer2, blocks: SquareStack, code: Braces } as const satisfies Record<EditorModeLink["label"], unknown>;

/**
 * The top bar's switch between the ways to edit the website (`editorModes`),
 * used by every editor: Drag & Drop, Edit with AI, UI Blocks and the Code
 * Editor. `onSwitch` saves first; while it runs the choices wait. With three
 * or more modes, narrow bars show icons with their names as tooltips; with two,
 * a phone keeps the open mode's name only, or Publish leaves the screen.
 */
export function ModeSwitch({
  modes,
  onSwitch,
  switching = false,
  labelsFrom = "xl",
  className,
}: {
  modes: readonly EditorModeLink[];
  onSwitch: (href: string) => void;
  switching?: boolean;
  /** From which width three or more modes show their names. */
  labelsFrom?: "md" | "xl";
  className?: string;
}) {
  const t = useTranslations("storeEditor.modeSwitch");
  const [picked, setPicked] = useState<string | null>(null);
  if (!modes.length) return null;
  const labelClass = modes.length < 3 ? undefined : labelsFrom === "md" ? "max-md:sr-only" : "max-xl:sr-only";
  return (
    <div role="group" aria-label={t("label")} className={cn("flex shrink-0 items-center gap-0.5 rounded-xl bg-(--s-fill) p-[3px]", className)}>
      {modes.map(({ mode, label, href }) => {
        const Icon = MODE_ICONS[label];
        const busy = switching && picked === href;
        const tone = "flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 text-[12.5px] font-bold whitespace-nowrap";
        const name = <span className={labelClass ?? (href ? "max-sm:sr-only" : undefined)}>{t(label)}</span>;
        if (!href) {
          return (
            <span key={mode} aria-current="true" title={labelClass && t(label)} className={cn(tone, "bg-(--s-surface) text-(--s-ink) shadow-sm")}>
              <Icon className="size-3.5" aria-hidden />
              {name}
            </span>
          );
        }
        return (
          <a
            key={mode}
            href={href}
            aria-label={t(`to.${label}`)}
            title={t(`to.${label}`)}
            aria-busy={busy || undefined}
            onClick={(event) => {
              // A plain click saves first; a new tab or window opens the link as it is.
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              if (switching) return;
              setPicked(href);
              onSwitch(href);
            }}
            className={cn(tone, "text-(--s-subtle) transition-colors hover:text-(--s-ink)", switching && "opacity-60")}
          >
            {busy ? <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden /> : <Icon className="size-3.5" aria-hidden />}
            {name}
          </a>
        );
      })}
    </div>
  );
}
