"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ClipboardPaste, Ellipsis, FileCode, LayoutTemplate, PanelBottom, PanelTop, RefreshCw, RotateCcw, ShoppingBag, TextCursorInput, TriangleAlert, type LucideIcon } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import type { IdePart } from "../ide/ide-adapter.types";
import { ICON_BUTTON } from "./section-list.client";
import type { PartRow } from "./ui-blocks.lib";

const PART_ICONS: Record<IdePart, LucideIcon> = { header: PanelTop, footer: PanelBottom, card: ShoppingBag };

export type PartAction = "change" | "edit" | "editCode" | "restore";

/** The header, footer and product card: what each is now, and what can be done with it. */
export function StoreParts({
  rows,
  selected,
  disabled,
  onSelect,
  onHover,
  onAction,
}: {
  rows: readonly PartRow[];
  selected: string | null;
  disabled: boolean;
  onSelect: (part: IdePart) => void;
  onHover: (part: IdePart | null) => void;
  onAction: (action: PartAction, part: IdePart) => void;
}) {
  const t = useTranslations("storeEditor.uiBlocks.parts");
  const tParts = useTranslations("storeEditor.ide.parts");
  return (
    <ul className="space-y-2" onPointerLeave={() => onHover(null)}>
      {rows.map(({ part, state, editable }) => {
        const Icon = PART_ICONS[part];
        const name = tParts(part);
        const code = state === "code";
        return (
          <li
            key={part}
            onPointerEnter={() => onHover(part)}
            className={cn(
              "flex flex-wrap items-center gap-x-1 gap-y-1.5 rounded-[14px] border bg-(--s-surface) p-1.5 ps-2 transition-[border-color,box-shadow]",
              selected === part ? "border-(--s-primary) shadow-[0_0_0_1px_var(--s-primary)]" : "border-(--s-line) hover:border-(--s-field-strong)",
            )}
          >
            <button type="button" aria-pressed={selected === part} onClick={() => onSelect(part)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] text-start">
              <span aria-hidden className={cn("grid size-8 shrink-0 place-items-center rounded-[10px]", code ? "bg-accent-soft text-accent-ink" : "bg-(--s-fill) text-(--s-muted)")}>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] leading-5 font-semibold text-(--s-ink)">{name}</span>
                <span className="block truncate text-[11.5px] leading-4 text-(--s-muted)">{t(`state.${state}`)}</span>
              </span>
            </button>
            {code ? (
              <>
                {editable && (
                  <Button type="button" size="sm" variant="outline" disabled={disabled} aria-label={t("editNamed", { name })} onClick={() => onAction("edit", part)} className="h-9 rounded-[11px] px-3 text-[12.5px] pointer-coarse:h-11">
                    <TextCursorInput aria-hidden />
                    {t("edit")}
                  </Button>
                )}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" disabled={disabled} aria-label={t("options", { name })} className={ICON_BUTTON}>
                      <Ellipsis className="size-4" aria-hidden />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-52">
                    <Item icon={RefreshCw} onSelect={() => onAction("change", part)}>
                      {t("replace")}
                    </Item>
                    <Item icon={FileCode} onSelect={() => onAction("editCode", part)}>
                      {t("editCode")}
                    </Item>
                    <DropdownMenuSeparator />
                    <Item icon={RotateCcw} onSelect={() => onAction("restore", part)}>
                      {t("restore")}
                    </Item>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button type="button" size="sm" variant="outline" disabled={disabled} aria-label={t("changeNamed", { name })} onClick={() => onAction("change", part)} className="h-9 rounded-[11px] px-3 text-[12.5px] pointer-coarse:h-11">
                {t("change")}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Item({ icon: Icon, onSelect, children }: { icon: LucideIcon; onSelect: () => void; children: ReactNode }) {
  return (
    // After the menu has closed: a dialog it opens must get the focus.
    <DropdownMenuItem onSelect={() => setTimeout(onSelect, 0)}>
      <Icon aria-hidden />
      {children}
    </DropdownMenuItem>
  );
}

/** Where the new header, footer or product card comes from: pasted code, or our ready design. */
export function ChangePartDialog({ part, hasProducts, onPaste, onReady, onClose }: { part: IdePart; hasProducts: boolean; onPaste: () => void; onReady: () => void; onClose: () => void }) {
  const t = useTranslations("storeEditor.uiBlocks.change");
  const tParts = useTranslations("storeEditor.ide.parts");
  // A card is read from a list of products, which is filled with the store's own.
  const canPaste = part !== "card" || hasProducts;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("title", { name: tParts(part) })}</DialogTitle>
          <DialogDescription>{t("body")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2.5">
          <Choice icon={ClipboardPaste} title={t("paste.title")} body={canPaste ? t(`paste.${part}`) : t("paste.needsProducts")} disabled={!canPaste} onClick={onPaste} />
          <Choice icon={LayoutTemplate} title={t("ready.title")} body={t(`ready.${part}`)} onClick={onReady} />
        </div>
        {part !== "card" && (
          <p className="flex items-start gap-2 rounded-xl bg-accent-soft p-3 text-xs leading-relaxed text-accent-ink">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {t(`warning.${part}`)}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Choice({ icon: Icon, title, body, disabled = false, onClick }: { icon: LucideIcon; title: string; body: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex items-start gap-3 rounded-[16px] border-[1.5px] border-(--s-line) bg-(--s-surface) p-3.5 text-start transition-colors enabled:hover:border-(--s-primary) enabled:hover:bg-(--s-tint) disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-(--s-hover) text-(--s-link)">
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 space-y-0.5">
        <span className="block text-sm font-bold text-(--s-ink)">{title}</span>
        <span className="block text-[12.5px] leading-relaxed text-(--s-muted)">{body}</span>
      </span>
    </button>
  );
}
