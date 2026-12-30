"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CaseSensitive, Replace, Search } from "lucide-react";
import type { SiteFile } from "@workspace/lib/store-sites/site-files";
import { Button } from "@workspace/ui/components/button";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@workspace/ui/components/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { cn } from "@workspace/ui/lib/utils";
import { quickOpen, searchFiles } from "./find.lib";
import { KindMark } from "./ide-files.client";
import { baseName } from "./site-tree.lib";

/** Ctrl/⌘P: go to a file by its name or its section's name. */
export function QuickOpenDialog({ open, onOpenChange, files, uiLocale, onPick }: { open: boolean; onOpenChange: (open: boolean) => void; files: readonly SiteFile[]; uiLocale: string; onPick: (id: string) => void }) {
  const t = useTranslations("storeEditor.ide.quickOpen");
  const [query, setQuery] = useState("");
  const found = useMemo(() => (open ? quickOpen(files, query) : []), [open, files, query]);
  // Adjusted during render: every opening starts empty.
  if (!open && query) setQuery("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="top-[12vh] max-w-xl translate-y-0 overflow-hidden p-0">
        <DialogHeader className="sr-only">
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("placeholder")}</DialogDescription>
        </DialogHeader>
        {/* Ranked by `quickOpen`, not by cmdk. */}
        <Command shouldFilter={false} className="rounded-none bg-transparent">
          <CommandInput value={query} onValueChange={setQuery} placeholder={t("placeholder")} />
          <CommandList className="max-h-[50vh] p-1.5">
            <CommandEmpty>{t("none")}</CommandEmpty>
            {found.map((file) => (
              <CommandItem
                key={file.id}
                value={file.id}
                onSelect={() => {
                  onOpenChange(false);
                  onPick(file.id);
                }}
                className="gap-2 py-2"
              >
                <KindMark kind={file.kind} />
                <span className="ide-name min-w-0 truncate text-[13px]">{file.path}</span>
                {file.title && <span className="ms-auto max-w-[45%] shrink-0 truncate text-xs text-(--s-subtle)">{uiLocale === "en" ? file.title.en : file.title.ar}</span>}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

/** Ctrl/⌘Shift+F: plain text in every file; replacing is for the open file only. */
export function IdeSearch({
  texts,
  canReplace,
  onPick,
  onReplace,
}: {
  /** Every file as it is in the editor. */
  texts: readonly { id: string; path: string; text: string }[];
  canReplace: boolean;
  onPick: (id: string, at: { line: number; column: number }) => void;
  onReplace: (query: string, replacement: string, matchCase: boolean) => void;
}) {
  const t = useTranslations("storeEditor.ide.search");
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const wanted = useDeferredValue(query);
  const result = useMemo(() => searchFiles(texts, wanted, matchCase), [texts, wanted, matchCase]);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 px-3 pb-3">
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-(--s-faint)" aria-hidden />
            <Input autoFocus dir="auto" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("placeholder")} aria-label={t("placeholder")} className="h-9 ps-9 text-[13px] [&::-webkit-search-cancel-button]:hidden" />
          </div>
          <button
            type="button"
            aria-pressed={matchCase}
            aria-label={t("matchCase")}
            title={t("matchCase")}
            onClick={() => setMatchCase((on) => !on)}
            className={cn("grid size-9 shrink-0 place-items-center rounded-[11px] transition-colors", matchCase ? "bg-(--s-hover) text-(--s-ink)" : "text-(--s-muted) hover:bg-(--s-fill)")}
          >
            <CaseSensitive className="size-[18px]" aria-hidden />
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <Input dir="auto" value={replacement} onChange={(e) => setReplacement(e.target.value)} placeholder={t("replacePlaceholder")} aria-label={t("replacePlaceholder")} className="h-9 min-w-0 flex-1 text-[13px]" />
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("replace")}
            title={t("replace")}
            disabled={!canReplace || !query}
            onClick={() => onReplace(query, replacement, matchCase)}
            className="size-9 shrink-0 rounded-[11px] text-(--s-muted)"
          >
            <Replace className="size-4" aria-hidden />
          </Button>
        </div>
        <p role="status" className="text-xs leading-5 text-(--s-subtle)">
          {!wanted ? t("hint") : result.capped ? t("capped", { count: result.total }) : t("results", { count: result.total })}
        </p>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        {result.files.map((file) => (
          <li key={file.id} className="pb-2">
            <p className="ide-name truncate px-2 py-1 text-start text-[12px] font-semibold text-(--s-ink)" title={file.path}>
              {baseName(file.path)} <span className="font-normal text-(--s-faint)">{file.path.slice(0, file.path.lastIndexOf("/"))}</span>
            </p>
            <ul>
              {file.matches.map((match) => (
                <li key={`${match.line}:${match.column}`}>
                  <button
                    type="button"
                    dir="ltr"
                    onClick={() => onPick(file.id, match)}
                    className="flex w-full items-baseline gap-2 rounded-lg px-2 py-1 text-left hover:bg-(--s-fill) max-lg:py-2"
                  >
                    <span className="w-7 shrink-0 text-right text-[11px] tabular-nums text-(--s-faint)">{match.line}</span>
                    <span className="ide-name min-w-0 truncate text-[12px] whitespace-pre text-(--s-body)">
                      {match.before}
                      <mark className="rounded-sm bg-(--ide-match) text-inherit">{match.match}</mark>
                      {match.after}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
