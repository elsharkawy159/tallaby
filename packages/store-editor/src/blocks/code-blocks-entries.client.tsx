"use client";

import { useTranslations } from "next-intl";
import { Bookmark, ClipboardPaste, EllipsisVertical, FileCode2, Replace } from "lucide-react";
import type { SectionInstance } from "@workspace/store-sections";
import { Button } from "@workspace/ui/components/button";
import { CommandGroup, CommandItem } from "@workspace/ui/components/command";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { useCodeBlocks, type CodeBlocksApi } from "./code-blocks.client";

/**
 * Where Paste code and My Blocks are offered (F-119e, code-blocks design §5).
 * Each entry renders nothing when the host doesn't have them.
 */

/** Top of the Add panel. */
export function PasteCodeEntry() {
  const t = useTranslations("storeEditor.paste.entry");
  const { paste } = useCodeBlocks();
  if (!paste) return null;
  return (
    <div className="px-3.5 pt-3">
      <button
        type="button"
        data-palette-entry="paste-code"
        onClick={() => paste({ mode: "insert", index: null })}
        className="flex w-full items-center gap-2.5 rounded-[14px] border border-(--tallaby-teal-100) bg-(--s-tint) px-2.5 py-2.5 text-start transition-[border-color,box-shadow] hover:border-(--s-primary) hover:shadow-[0_8px_18px_rgb(13_55_67/0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-(--s-line)"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-(--s-hover) text-(--s-primary)" aria-hidden>
          <ClipboardPaste className="size-4" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-xs font-semibold text-(--s-ink)">{t("label")}</span>
          <span className="block text-[11px] leading-snug text-muted-foreground">{t("hint")}</span>
        </span>
      </button>
    </div>
  );
}

/** Quick insert (Ctrl+K and the canvas "+"): the first row. */
export function QuickPasteItem({ index, onDone }: { index: number | null; onDone: () => void }) {
  const t = useTranslations("storeEditor.paste.entry");
  const { paste } = useCodeBlocks();
  if (!paste) return null;
  return (
    <CommandGroup>
      <CommandItem
        value={`paste code html chatgpt ${t("label")} ${t("hint")}`}
        onSelect={() => {
          onDone();
          paste({ mode: "insert", index });
        }}
      >
        <ClipboardPaste aria-hidden />
        <span>{t("label")}</span>
        <span className="truncate text-xs text-muted-foreground">{t("hint")}</span>
      </CommandItem>
    </CommandGroup>
  );
}

/** Pages › New page: makes the page from code. */
export function PasteNewPage({ disabled }: { disabled: boolean }) {
  const t = useTranslations("storeEditor.paste.entry");
  const { paste } = useCodeBlocks();
  if (!paste) return null;
  return (
    <div className="space-y-1.5 border-t border-(--s-line) pt-2.5">
      <Button type="button" size="sm" variant="outline" className="w-full" disabled={disabled} onClick={() => paste({ mode: "page" })}>
        <FileCode2 aria-hidden />
        {t("page")}
      </Button>
      <p className="text-xs text-muted-foreground">{t("hint")}</p>
    </div>
  );
}

/** What a page section's menus offer; empty when the host has neither. */
export function useSectionMenu(section: SectionInstance | null | undefined) {
  const t = useTranslations("storeEditor");
  const { paste, blocks }: CodeBlocksApi = useCodeBlocks();
  if (!section) return [];
  return [
    ...(paste ? [{ key: "replace", label: t("paste.entry.replace"), icon: Replace, run: () => paste({ mode: "replace", sectionId: section.id }) }] : []),
    ...(blocks ? [{ key: "save", label: t("blocks.save"), icon: Bookmark, run: () => blocks.save(section) }] : []),
  ];
}

/** Rows of the canvas's right-click menu, for the page section the selection is in. */
export function SectionMenuItems({ section }: { section: SectionInstance | null }) {
  const items = useSectionMenu(section);
  if (!items.length) return null;
  return (
    <>
      {items.map(({ key, label, icon: Icon, run }) => (
        <DropdownMenuItem key={key} onSelect={run}>
          <Icon aria-hidden />
          {label}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
    </>
  );
}

/** "More" in a section's header: the sidebar, and the inspector sheet on phones. */
export function SectionMoreMenu({ section, className }: { section: SectionInstance | null; className?: string }) {
  const t = useTranslations("storeEditor");
  const items = useSectionMenu(section);
  if (!items.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={t("more")} title={t("more")} className={className}>
          <EllipsisVertical className="size-3.5" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map(({ key, label, icon: Icon, run }) => (
          <DropdownMenuItem key={key} onSelect={run}>
            <Icon aria-hidden />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
