"use client";

import { useTranslations } from "next-intl";
import { ChevronDown, Heading, ImageIcon, LayoutTemplate, Minus, MousePointerClick, PanelTop, Plus, Share2, ShoppingBag, Tag, Trash2, Type, type LucideIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { blockSendError, EMAIL_BLOCK_TYPES, EMAIL_BLOCKS_MAX, type EmailBlock, type EmailBlockType, type EmailDesign } from "@workspace/lib/email-campaigns";
import { SortableList } from "@/components/form/sortable-list.client";
import { IconButton, SectionCard, SellerButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { BlockFields, type EditorChoices } from "./block-fields.client";
import { removeBlock, replaceBlock } from "./email-editor.lib";

const ICONS: Record<EmailBlockType, LucideIcon> = {
  header: PanelTop,
  heading: Heading,
  text: Type,
  image: ImageIcon,
  button: MousePointerClick,
  products: ShoppingBag,
  coupon: Tag,
  divider: Minus,
  social: Share2,
};

/** The parts of the email: sort by Drag & Drop, open one to change it, add or remove. */
export function EmailBlocksCard({
  design,
  choices,
  openId,
  disabled,
  onOpen,
  onChange,
  onAdd,
  onTemplates,
}: {
  design: EmailDesign;
  choices: EditorChoices;
  openId: string | null;
  disabled: boolean;
  onOpen: (id: string | null) => void;
  onChange: (design: EmailDesign) => void;
  onAdd: (type: EmailBlockType) => void;
  onTemplates: () => void;
}) {
  const t = useTranslations("emailCampaigns");

  const summary = (block: EmailBlock): string => {
    if (block.type === "heading" || block.type === "text") return block.text;
    if (block.type === "button") return block.label;
    if (block.type === "image") return block.alt;
    if (block.type === "products") return block.productIds.length ? t("editor.products.short", { count: block.productIds.length }) : "";
    if (block.type === "coupon") return choices.coupons.find((coupon) => coupon.id === block.couponId)?.code ?? "";
    return "";
  };

  return (
    <SectionCard
      icon={LayoutTemplate}
      title={t("editor.partsTitle")}
      description={t("editor.partsDescription")}
      action={
        <SellerButton type="button" size="sm" variant="outline" disabled={disabled} onClick={onTemplates}>
          {t("editor.useTemplate")}
        </SellerButton>
      }
    >
      {design.blocks.length > 0 && (
        <SortableList
          id="email-blocks"
          className="gap-2"
          items={design.blocks}
          getId={(block) => block.id}
          handleLabel={(block) => t("editor.drag", { part: t(`editor.blocks.${block.type}`) })}
          disabled={disabled}
          onReorder={(blocks) => onChange({ ...design, blocks })}
          renderItem={(block, _index, { isDragging, handle }) => {
            const Icon = ICONS[block.type];
            const name = t(`editor.blocks.${block.type}`);
            const problem = blockSendError(block);
            const open = openId === block.id && block.type !== "divider";
            const text = problem ? t(`errors.${problem}`) : summary(block);
            return (
              <div className={cn("rounded-2xl border bg-(--s-surface)", open ? "border-(--s-primary)" : "border-(--s-line)", isDragging && "shadow-lg")}>
                <div className="flex items-center gap-1 p-1.5">
                  {handle}
                  <button
                    type="button"
                    disabled={block.type === "divider"}
                    aria-expanded={block.type === "divider" ? undefined : open}
                    onClick={() => onOpen(open ? null : block.id)}
                    className="flex min-h-(--s-h-md) min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg px-1 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                  >
                    <Icon className="size-4 shrink-0 text-(--s-subtle)" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <b className="block text-[13px] font-bold text-(--s-text)">{name}</b>
                      {text && <small className={cn("block truncate text-xs", problem ? "text-accent-ink" : "text-(--s-subtle)")}>{text}</small>}
                    </span>
                    {block.type !== "divider" && <ChevronDown className={cn("size-4 shrink-0 text-(--s-subtle) transition-transform duration-150", open && "rotate-180")} aria-hidden />}
                  </button>
                  <IconButton disabled={disabled} aria-label={t("editor.remove", { part: name })} onClick={() => onChange(removeBlock(design, block.id))}>
                    <Trash2 aria-hidden />
                  </IconButton>
                </div>
                {open && (
                  <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-4 border-t border-(--s-line-soft) p-3.5">
                    <BlockFields block={block} design={design} choices={choices} onChange={(next) => onChange(replaceBlock(design, next))} />
                  </fieldset>
                )}
              </div>
            );
          }}
        />
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SellerButton type="button" variant="outline" className="self-start" disabled={disabled || design.blocks.length >= EMAIL_BLOCKS_MAX}>
            <Plus aria-hidden />
            {t("editor.add")}
          </SellerButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-(--radix-dropdown-menu-content-available-height) min-w-52 overflow-y-auto">
          {EMAIL_BLOCK_TYPES.map((type) => {
            const Icon = ICONS[type];
            return (
              <DropdownMenuItem key={type} className="min-h-(--s-h-md) gap-2.5" onSelect={() => onAdd(type)}>
                <Icon className="size-4" aria-hidden />
                {t(`editor.blocks.${type}`)}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      {design.blocks.length >= EMAIL_BLOCKS_MAX && <p className="text-xs text-(--s-faint)">{t("editor.full", { max: EMAIL_BLOCKS_MAX })}</p>}
    </SectionCard>
  );
}
