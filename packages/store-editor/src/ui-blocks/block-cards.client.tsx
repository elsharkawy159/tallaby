"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Ellipsis, LoaderCircle, PenLine, Plus, Trash2 } from "lucide-react";
import type { DesignSystem, SiteLocale } from "@workspace/store-sections";
import type { SavedBlock } from "@workspace/lib/store-sites/blocks";
import { withSectionHidden } from "@workspace/lib/store-sites/site-files";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { cn } from "@workspace/ui/lib/utils";
import { CodePreviewProvider, renderCanvasCodeNode } from "../code/code-preview.client";
import type { IdeAdapter } from "../ide/ide-adapter.types";
import type { IdePreviewStore } from "../ide/ide-preview.client";
import { SitePreview } from "../preview/site-preview.client";
import { ICON_BUTTON, KindIcon } from "./section-list.client";

export type BlockLook = { view: IdePreviewStore; designSystem: DesignSystem; defaultLocale: SiteLocale; locale: SiteLocale; adapter: Pick<IdeAdapter, "previewCode"> };

const WIDTH = 1024;
const HEIGHT = 640;

/** A saved block as the store draws it, small. Nothing is drawn or asked of the host before it scrolls into view. */
function BlockThumbnail({ block, look }: { block: SavedBlock; look: BlockLook }) {
  const box = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const seen = new IntersectionObserver(([entry]) => entry?.isIntersecting && setVisible(true), { rootMargin: "120px" });
    const sized = new ResizeObserver(() => setScale(element.clientWidth / WIDTH));
    seen.observe(element);
    sized.observe(element);
    return () => {
      seen.disconnect();
      sized.disconnect();
    };
  }, []);
  const { view, designSystem, defaultLocale, locale, adapter } = look;
  const sections = useMemo(() => [withSectionHidden(block.instance, false)], [block.instance]);
  // One per block: two copies of the same section hold elements with the same ids.
  const code = useMemo(() => ({ preview: adapter.previewCode }), [adapter]);
  return (
    <span ref={box} aria-hidden dir="ltr" className="relative block aspect-[16/10] w-full overflow-hidden bg-white">
      {visible && scale > 0 ? (
        <span className="pointer-events-none absolute start-0 top-0 block origin-top-left [&_iframe]:rounded-none [&_iframe]:border-0" style={{ width: WIDTH, height: HEIGHT, transform: `scale(${scale})` }}>
          <CodePreviewProvider code={code} locale={locale}>
            <SitePreview
              className="h-full"
              store={view.store}
              catalog={view.catalog}
              sections={sections}
              header={null}
              footer={null}
              designSystem={designSystem}
              locale={locale}
              defaultLocale={defaultLocale}
              fontClassName={view.fontClassName}
              pages={view.pages[locale]}
              renderCodeNode={renderCanvasCodeNode}
              bottomNav={false}
            />
          </CodePreviewProvider>
        </span>
      ) : (
        <LoaderCircle className="absolute inset-0 m-auto size-4 animate-spin text-neutral-400 motion-reduce:animate-none" />
      )}
    </span>
  );
}

/** My Blocks as cards. A click adds a copy to the page; without `onRename` and `onDelete` the cards only add. */
export function BlockCards({
  blocks,
  look,
  disabled,
  onAdd,
  onRename,
  onDelete,
  className,
}: {
  blocks: readonly SavedBlock[];
  look: BlockLook;
  disabled: boolean;
  onAdd: (block: SavedBlock) => void;
  onRename?: (block: SavedBlock) => void;
  onDelete?: (block: SavedBlock) => void;
  className?: string;
}) {
  const t = useTranslations("storeEditor.uiBlocks.blocks");
  return (
    <ul className={cn("grid grid-cols-2 gap-2.5", className)}>
      {blocks.map((block) => (
        <li key={block.id} className="group overflow-hidden rounded-[14px] border border-(--s-line) bg-(--s-surface) transition-colors hover:border-(--s-primary)">
          <button type="button" disabled={disabled} aria-label={t("add", { name: block.name })} title={t("addTitle")} onClick={() => onAdd(block)} className="relative block w-full border-b border-(--s-line) disabled:opacity-60">
            <BlockThumbnail block={block} look={look} />
            <span aria-hidden className="absolute end-2 bottom-2 grid size-8 place-items-center rounded-full bg-(--s-primary) text-(--primary-foreground) shadow-(--s-shadow-menu)">
              <Plus className="size-4" />
            </span>
          </button>
          <div className="flex items-center gap-2 p-1.5 ps-2">
            {!onRename && <KindIcon kind={block.kind} />}
            <p dir="auto" className="min-w-0 flex-1 truncate [text-align:match-parent] text-[12.5px] font-semibold text-(--s-ink)" title={block.name}>
              {block.name}
            </p>
            {onRename && onDelete && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" disabled={disabled} aria-label={t("options", { name: block.name })} className={cn(ICON_BUTTON, "size-8")}>
                    <Ellipsis className="size-4" aria-hidden />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => setTimeout(() => onRename(block), 0)}>
                    <PenLine aria-hidden />
                    {t("rename")}
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onSelect={() => setTimeout(() => onDelete(block), 0)}>
                    <Trash2 aria-hidden />
                    {t("delete")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** "From My Blocks" between two sections. */
export function PickBlockDialog({ blocks, look, onAdd, onClose }: { blocks: readonly SavedBlock[]; look: BlockLook; onAdd: (block: SavedBlock) => void; onClose: () => void }) {
  const t = useTranslations("storeEditor.uiBlocks.blocks");
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[min(760px,88dvh)] flex-col sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("pickTitle")}</DialogTitle>
          <DialogDescription>{t("pickBody")}</DialogDescription>
        </DialogHeader>
        <div className="-mx-1 min-h-0 flex-1 overflow-y-auto p-1">
          {blocks.length ? <BlockCards blocks={blocks} look={look} disabled={false} onAdd={onAdd} className="sm:grid-cols-3" /> : <p className="py-8 text-center text-sm text-(--s-muted)">{t("empty")}</p>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
