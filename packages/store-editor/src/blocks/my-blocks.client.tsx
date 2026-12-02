"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Bookmark, ChevronDown, Code, EllipsisVertical, LayoutTemplate, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { MAX_BLOCK_NAME_LENGTH } from "@workspace/lib/store-sites/blocks";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import type { SavedBlock } from "../adapter.types";
import { matchesSearch } from "../lib/editor-palette.lib";
import { useCodeBlocks } from "./code-blocks.client";

/** The seller's saved blocks whose name matches the panel's search. */
export const matchingBlocks = (blocks: readonly SavedBlock[], query: string) => blocks.filter((block) => !query.trim() || matchesSearch(query, block.name));

/**
 * Add › Sections › My Blocks (F-119e): sections the seller saved, by name.
 * A click adds a copy after the selection; each one can be renamed or deleted.
 * Nothing is rendered when the host has no blocks. While searching, only
 * matches show (and nothing when there are none).
 */
export function MyBlocks({ query, onInsert }: { query: string; onInsert: (block: SavedBlock) => boolean }) {
  const t = useTranslations("storeEditor.blocks");
  const { blocks } = useCodeBlocks();
  const [open, setOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<SavedBlock | null>(null);
  const load = blocks?.load;
  const idle = blocks?.state.status === "idle";
  useEffect(() => {
    if (idle) load?.();
  }, [idle, load]);
  if (!blocks) return null;

  const { status, items } = blocks.state;
  const searching = query.trim() !== "";
  const shown = matchingBlocks(items, query);
  if (searching && shown.length === 0) return null;
  const expanded = open || searching;

  return (
    <section className="border-b" data-my-blocks="">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={expanded}
        aria-controls="library-my-blocks"
        className="flex w-full items-center gap-2.5 py-3 text-start text-foreground/90 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Bookmark className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{t("title")}</span>
        {items.length > 0 && <span className="font-montserrat text-xs tabular-nums text-muted-foreground">{items.length}</span>}
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", !expanded && "-rotate-90 rtl:rotate-90")} aria-hidden />
      </button>
      {expanded && (
        <div id="library-my-blocks" className="pb-4">
          {(status === "idle" || status === "loading") && (
            <p className="flex items-center gap-2 py-2 text-xs text-muted-foreground" aria-live="polite">
              <Loader2 className="size-3.5 animate-spin" aria-hidden />
              {t("loading")}
            </p>
          )}
          {status === "error" && (
            <div className="flex items-center justify-between gap-2 text-xs" role="alert">
              <span>{t("loadFailed")}</span>
              <Button type="button" size="sm" variant="outline" onClick={blocks.load}>
                {t("retry")}
              </Button>
            </div>
          )}
          {status === "ready" && items.length === 0 && <p className="rounded-[14px] border border-dashed p-3 text-xs leading-relaxed text-muted-foreground">{t("empty")}</p>}
          <ul className="space-y-1.5">
            {shown.map((block) => {
              const Icon = block.kind === "code" ? Code : LayoutTemplate;
              return (
                <li key={block.id} className="flex items-center gap-1 rounded-[14px] border border-(--s-line) bg-(--s-surface) transition-colors hover:border-(--s-primary)">
                  {renaming === block.id ? (
                    <RenameInput
                      block={block}
                      label={t("name")}
                      onDone={(name) => {
                        setRenaming(null);
                        if (name && name !== block.name) void blocks.rename(block.id, name);
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      title={t("insert")}
                      onClick={() => {
                        if (onInsert(block)) toast.success(t("inserted"));
                        else toast.error(t("pageFull"));
                      }}
                      className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[14px] px-2.5 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="grid size-7 shrink-0 place-items-center rounded-md border bg-muted/40 text-muted-foreground">
                        <Icon className="size-3.5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-(--s-body)">
                        <bdi>{block.name}</bdi>
                      </span>
                    </button>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={t("options", { name: block.name })}
                        className="me-1 grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <EllipsisVertical className="size-4" aria-hidden />
                      </button>
                    </DropdownMenuTrigger>
                    {/* The name field opens as the menu closes: the menu must not take the focus back. */}
                    <DropdownMenuContent align="end" onCloseAutoFocus={(event) => event.preventDefault()}>
                      <DropdownMenuItem onSelect={() => setRenaming(block.id)}>
                        <Pencil aria-hidden />
                        {t("rename")}
                      </DropdownMenuItem>
                      <DropdownMenuItem variant="destructive" onSelect={() => setTimeout(() => setDeleting(block), 0)}>
                        <Trash2 aria-hidden />
                        {t("delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <AlertDialog open={deleting !== null} onOpenChange={(value) => !value && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle", { name: deleting?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("deleteBody")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={() => {
                if (deleting) void blocks.remove(deleting.id);
              }}
            >
              {t("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function RenameInput({ block, label, onDone }: { block: SavedBlock; label: string; onDone: (name: string | null) => void }) {
  return (
    <input
      autoFocus
      aria-label={label}
      defaultValue={block.name}
      maxLength={MAX_BLOCK_NAME_LENGTH}
      className="m-1.5 h-8 min-w-0 flex-1 rounded-lg border bg-background px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      onFocus={(event) => event.target.select()}
      onBlur={(event) => onDone(event.target.value.trim() || null)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          event.stopPropagation();
          event.currentTarget.value = block.name;
          event.currentTarget.blur();
        }
      }}
    />
  );
}
