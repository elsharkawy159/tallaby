"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { SiteFile } from "@workspace/lib/store-sites/site-files";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@workspace/ui/components/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { quickOpen, searchFiles } from "./find.lib";
import { COMMAND_IDS, keysOf, keysText, menuOf, type CommandId } from "./ide-commands.lib";
import { WhenOpen } from "./ide-dialogs.client";
import { KindMark } from "./ide-files.client";
import type { IdeBuffer } from "./ide-sync.lib";
import { isMac } from "./ide-text.client";
import { QUICK_PREFIXES, fileSymbols, matchesWords, parseLine, parseQuick, type QuickMode } from "./quick-input.lib";
import { baseName } from "./site-tree.lib";

const MAX_ROWS = 60;
const MODES: QuickMode[] = ["files", "commands", "text", "symbols", "line"];
const MODE_COMMANDS: Partial<Record<QuickMode, CommandId>> = { files: "goFile", commands: "commands", text: "findInFiles", symbols: "goSymbol", line: "goLine" };

/** Go to a file, a command, text, a place in the file or a line: one box, by its first character (as in VS Code). */
export function QuickInput({
  value,
  onValue,
  files,
  texts,
  recent,
  active,
  uiLocale,
  canRun,
  onPick,
  onCommand,
  onClosed,
}: {
  /** What is typed; null = closed. */
  value: string | null;
  onValue: (value: string | null) => void;
  files: readonly SiteFile[];
  texts: readonly { id: string; path: string; text: string }[];
  /** The files opened last, the newest first. */
  recent: readonly string[];
  active: IdeBuffer | null;
  uiLocale: string;
  canRun: (id: CommandId) => boolean;
  onPick: (id: string, at?: { line: number; column: number }) => void;
  onCommand: (id: CommandId) => void;
  /** After it closed: puts the cursor back in the text. */
  onClosed: () => void;
}) {
  const t = useTranslations("storeEditor.ide");
  const w = useTranslations("storeEditor.ide.workbench");
  const mac = isMac();
  // Kept while the box fades out, so its rows don't change under the pointer.
  const [last, setLast] = useState("");
  if (value !== null && value !== last) setLast(value);
  const { mode, query } = parseQuick(value ?? last);
  const open = value !== null;

  const found = useMemo(() => {
    if (mode !== "files") return { recent: [], files: [] };
    if (query) return { recent: [], files: quickOpen(files, query, MAX_ROWS) };
    const byId = new Map(files.map((file) => [file.id, file]));
    const last = recent.flatMap((id) => byId.get(id) ?? []);
    return { recent: last, files: files.filter((file) => !last.includes(file)).slice(0, MAX_ROWS) };
  }, [mode, query, files, recent]);
  const commands = useMemo(
    () => (mode === "commands" ? COMMAND_IDS.filter((id) => id !== "commands" && canRun(id) && matchesWords(query, [w(`menus.${menuOf(id)}`), w(`commands.${id}`), id])) : []),
    [mode, query, canRun, w],
  );
  const matches = useMemo(
    () => (mode === "text" && query ? searchFiles(texts, query).files.flatMap((file) => file.matches.map((match) => ({ file, match }))).slice(0, MAX_ROWS) : []),
    [mode, query, texts],
  );
  const symbols = useMemo(() => (mode === "symbols" && active ? fileSymbols(active.text, active.kind).filter((s) => matchesWords(query, [s.name])) : []), [mode, query, active]);
  const line = mode === "line" ? parseLine(query) : null;

  const input = useRef<HTMLInputElement>(null);
  /** With the cursor after the first character: a selected `>` would be typed over. */
  const focusEnd = () => {
    input.current?.focus();
    input.current?.setSelectionRange(input.current.value.length, input.current.value.length);
  };
  const close = () => onValue(null);
  const pick = (id: string, at?: { line: number; column: number }) => {
    close();
    onPick(id, at);
  };
  const fileRow = (file: SiteFile) => (
    <CommandItem key={file.id} value={file.id} onSelect={() => pick(file.id)}>
      <KindMark kind={file.kind} />
      <span className="ide-name shrink-0 text-[13px]">{baseName(file.path)}</span>
      <span className="ide-name min-w-0 truncate text-[12px] text-(--s-faint)">{file.path.slice(0, file.path.lastIndexOf("/"))}</span>
      {file.title && <End>{uiLocale === "en" ? file.title.en : file.title.ar}</End>}
    </CommandItem>
  );
  const keysEnd = (id: CommandId) => {
    const keys = keysOf(id, mac);
    return keys && <End mono>{keysText(keys, mac)}</End>;
  };
  const modeRows = () => MODES.filter((other) => other !== mode && (active || (other !== "symbols" && other !== "line"))).map((other) => (
    <CommandItem
      key={other}
      value={`mode:${other}`}
      onSelect={() => {
        onValue(other === "files" ? "" : QUICK_PREFIXES[other]);
        requestAnimationFrame(focusEnd);
      }}
    >
      <span>{w(`quick.modes.${other}`)}</span>
      {other !== "files" && <span className="ide-name text-(--s-subtle)">{QUICK_PREFIXES[other]}</span>}
      {keysEnd(MODE_COMMANDS[other]!)}
    </CommandItem>
  ));

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && close()}>
      <DialogContent
        dir="ltr"
        showCloseButton={false}
        className="ide-quick top-2 max-w-[620px] translate-y-0 overflow-hidden p-0 sm:max-w-[620px] rtl:-translate-x-1/2"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          focusEnd();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{w("quick.title")}</DialogTitle>
          <DialogDescription>{w("quick.placeholder")}</DialogDescription>
        </DialogHeader>
        {/* Ranked here, not by cmdk. */}
        <Command shouldFilter={false} className="rounded-none bg-transparent">
          <CommandInput
            ref={input}
            // The hint reads in the seller's language; what is typed is code and file names.
            dir={(value ?? last) || uiLocale === "en" ? "ltr" : "rtl"}
            className="text-left"
            value={value ?? last}
            onValueChange={(next) => open && onValue(next)}
            placeholder={w("quick.placeholder")}
          />
          <CommandList className="max-h-[56vh] p-1.5">
            <WhenOpen
              draw={() => (
                <>
                  <CommandEmpty>{mode === "text" && !query ? w("quick.typeText") : mode === "line" ? w("quick.typeLine") : mode === "files" ? t("quickOpen.none") : w("quick.none")}</CommandEmpty>
                  {mode === "files" && (
                    <>
                      {!query && <CommandGroup>{modeRows()}</CommandGroup>}
                      {found.recent.length > 0 && <CommandGroup heading={w("quick.recent")}>{found.recent.map(fileRow)}</CommandGroup>}
                      {found.files.length > 0 && <CommandGroup heading={query ? undefined : t("files")}>{found.files.map(fileRow)}</CommandGroup>}
                    </>
                  )}
                  {mode === "help" && <CommandGroup>{modeRows()}</CommandGroup>}
                  {mode === "commands" &&
                    commands.map((id) => (
                      <CommandItem
                        key={id}
                        value={id}
                        onSelect={() => {
                          close();
                          onCommand(id);
                        }}
                      >
                        <span className="min-w-0 truncate">
                          <span className="text-(--s-subtle)">{w(`menus.${menuOf(id)}`)}: </span>
                          {w(`commands.${id}`)}
                        </span>
                        {keysEnd(id)}
                      </CommandItem>
                    ))}
                  {matches.map(({ file, match }) => (
                    <CommandItem key={`${file.id}:${match.line}:${match.column}`} value={`${file.id}:${match.line}:${match.column}`} onSelect={() => pick(file.id, match)}>
                      <span className="ide-name min-w-0 truncate text-[12.5px] whitespace-pre">
                        {match.before}
                        <mark className="rounded-sm bg-(--ide-match) text-inherit">{match.match}</mark>
                        {match.after}
                      </span>
                      <End mono>{`${baseName(file.path)}:${match.line}`}</End>
                    </CommandItem>
                  ))}
                  {active &&
                    symbols.slice(0, MAX_ROWS * 3).map((symbol) => (
                      <CommandItem key={`${symbol.line}:${symbol.column}`} value={`${symbol.line}:${symbol.column}`} onSelect={() => pick(active.id, symbol)}>
                        <span className="ide-name min-w-0 truncate text-[13px]">{symbol.name}</span>
                        <End>{`${w(`quick.symbols.${symbol.kind}`)} · ${symbol.line}`}</End>
                      </CommandItem>
                    ))}
                  {active && line && (
                    <CommandItem value="line" onSelect={() => pick(active.id, line)}>
                      {w("quick.goLine", { line: line.line })}
                    </CommandItem>
                  )}
                </>
              )}
            />
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

function End({ mono, children }: { mono?: boolean; children: ReactNode }) {
  return <span className={`ms-auto max-w-[45%] shrink-0 truncate ps-3 text-xs text-(--s-subtle) ${mono ? "ide-name" : ""}`}>{children}</span>;
}
