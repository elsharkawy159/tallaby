"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LAYOUT_PRESETS, LIBRARY_CATEGORIES, getElementDefinition } from "@workspace/store-sections/render";
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@workspace/ui/components/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { QuickPasteItem } from "../blocks/code-blocks-entries.client";
import type { EditorAdapter } from "../adapter.types";
import type { EditorCommands } from "../lib/editor-commands.lib";
import { ELEMENT_ICONS, LIBRARY_ICONS, PRESET_ICONS, SECTION_GROUP_ICONS } from "../lib/editor-icons.lib";
import { insertLibraryEntry, type EditorLibraryCard } from "../lib/liquid-library.lib";
import { recordUse, sectionGroups } from "../lib/editor-palette.lib";
import { offeredPaletteTypes } from "../lib/editor-pages.lib";
import { SHORTCUTS } from "../state/use-editor-shortcuts.client";

const pick = (value: { ar: string; en: string }, locale: string) => (locale === "en" ? value.en : value.ar) || value.ar;

/**
 * Quick insert (Ctrl+K and the canvas "+", P4B-11): sections, layouts and
 * elements in one searchable list. With `index`, sections go at that place.
 * With the Liquid library on (`library`, F-146b), its sections are listed
 * instead of the older section groups, built by the host and placed at
 * `index` too (after the selection without one), like Add › Sections.
 */
export function QuickInsertDialog({
  open,
  onOpenChange,
  index,
  commands,
  uiLocale,
  productParts = false,
  library,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  index: number | null;
  commands: EditorCommands;
  uiLocale: string;
  /** The page is the product page: product elements are offered too. */
  productParts?: boolean;
  /** The Liquid library's cards, the host's builder and the page being edited. */
  library?: { cards: readonly EditorLibraryCard[]; build: NonNullable<EditorAdapter["buildLibrarySection"]>; pageId: string };
}) {
  const t = useTranslations("storeEditor.quickInsert");
  const tAdd = useTranslations("storeEditor.add");
  const tErrors = useTranslations("storeEditor.errors");
  const tDnd = useTranslations("storeEditor.dnd");
  const done = () => onOpenChange(false);
  const addLibrary = async (lib: NonNullable<typeof library>, card: EditorLibraryCard) => {
    done();
    const result = await insertLibraryEntry(lib.build, commands.addLibrarySection, card.id, index === null ? undefined : { pageId: lib.pageId, index });
    if (!result.ok) toast.error(result.error === "notPlaced" ? tDnd("limit") : tErrors(result.error));
  };
  return (
    <CommandDialog open={open} onOpenChange={onOpenChange} title={t("title")} description={t("description")}>
      <CommandInput placeholder={t("placeholder")} />
      <CommandList>
        <CommandEmpty>{tAdd("noResults")}</CommandEmpty>
        <QuickPasteItem index={index} onDone={done} />
        {library ? (
          <CommandGroup heading={tAdd("tabs.sections")}>
            {library.cards.map((card) => {
              const Icon = LIBRARY_ICONS[LIBRARY_CATEGORIES.find((c) => c.id === card.category)?.icon ?? "layout-grid"] ?? LIBRARY_ICONS["layout-grid"]!;
              return (
                <CommandItem
                  key={card.id}
                  value={`liquid ${card.id} ${card.name.ar ?? ""} ${card.name.en ?? ""}`}
                  keywords={[...(card.keywords ?? [])]}
                  onSelect={() => void addLibrary(library, card)}
                >
                  <Icon aria-hidden />
                  {(uiLocale === "en" ? card.name.en : card.name.ar) || card.name.ar || card.name.en}
                </CommandItem>
              );
            })}
          </CommandGroup>
        ) : (
        <CommandGroup heading={tAdd("tabs.sections")}>
          {sectionGroups()
            .filter(({ definition }) => !definition.chrome)
            .map(({ key, definition }) => {
              const Icon = SECTION_GROUP_ICONS[key];
              return (
                <CommandItem
                  key={key}
                  value={`section ${tAdd(`sectionGroups.${key}`)} ${definition.displayName.ar} ${definition.displayName.en}`}
                  onSelect={() => {
                    if (index === null) commands.addSection(definition);
                    else commands.addSectionAt(definition, index);
                    recordUse(`section:${definition.id}`);
                    done();
                  }}
                >
                  <Icon aria-hidden />
                  {tAdd(`sectionGroups.${key}`)}
                </CommandItem>
              );
            })}
        </CommandGroup>
        )}
        <CommandGroup heading={tAdd("layouts")}>
          {LAYOUT_PRESETS.map((preset) => {
            const Icon = PRESET_ICONS[preset.id] ?? ELEMENT_ICONS.grid;
            return (
              <CommandItem
                key={preset.id}
                value={`layout ${preset.label.ar} ${preset.label.en} ${preset.keywords.join(" ")}`}
                onSelect={() => {
                  commands.addPreset(preset);
                  recordUse(`preset:${preset.id}`);
                  done();
                }}
              >
                <Icon aria-hidden />
                {pick(preset.label, uiLocale)}
              </CommandItem>
            );
          })}
        </CommandGroup>
        <CommandGroup heading={tAdd("tabs.elements")}>
          {offeredPaletteTypes(productParts).map((type) => {
            const definition = getElementDefinition(type)!;
            const Icon = ELEMENT_ICONS[type];
            return (
              <CommandItem
                key={type}
                value={`element ${definition.label.ar} ${definition.label.en} ${definition.keywords.join(" ")}`}
                onSelect={() => {
                  commands.addElement(type);
                  recordUse(`el:${type}`);
                  done();
                }}
              >
                <Icon aria-hidden />
                {pick(definition.label, uiLocale)}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

/** Keyboard shortcuts dialog (`?`, reference `keyboard-shortcuts-dialog.tsx`). */
export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("storeEditor.shortcuts");
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-[60dvh] flex-col gap-1.5 overflow-y-auto text-xs">
          {SHORTCUTS.map((shortcut) => (
            <li key={shortcut.action} className="flex items-center justify-between gap-4 rounded-[10px] bg-(--s-tint) px-2.5 py-2 text-(--s-muted)">
              <span>{t(`actions.${shortcut.action}`)}</span>
              <span dir="ltr" className="flex gap-1">
                {shortcut.keys.map((key) => (
                  <kbd key={key} className="whitespace-nowrap rounded-md border border-(--s-line) bg-(--s-surface) px-1.5 font-montserrat text-[10.5px] font-semibold text-(--s-text)">
                    {key === "Mod" ? (mac ? "⌘" : "Ctrl") : key}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
