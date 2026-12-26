"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Columns3, FolderTree, Link2, MessageCircle, Plus, Tags, Text, Trash2, type LucideIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import {
  COLUMN_LIMIT,
  MAX_COLUMN_LINKS,
  MAX_FOOTER_COLUMNS,
  MAX_MENU_ITEMS,
  MAX_SUB_LINKS,
  chromeText,
  menuItemLabel,
  type ChromeLink,
  type ChromeMenuItem,
  type FooterColumn,
  type FooterColumnType,
} from "@workspace/store-sections/render";
import { SortableList } from "@/components/form/sortable-list.client";
import { Field, IconButton, NativeSelect, SellerButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { LinkField, TextsField, ToggleRow, useChromeData } from "./chrome-fields.client";
import { categoryPath, labelFor, newId, withEntry } from "./chrome.lib";

/** A row that opens in place for its settings, with its grip and delete button. */
function EntryRow({
  handle,
  icon: Icon,
  title,
  note,
  open,
  onToggle,
  onRemove,
  removeLabel,
  dragging,
  children,
}: {
  handle: ReactNode;
  icon: LucideIcon;
  title: string;
  note?: string;
  open: boolean;
  onToggle: () => void;
  onRemove: () => void;
  removeLabel: string;
  dragging: boolean;
  children: ReactNode;
}) {
  const { disabled } = useChromeData();
  return (
    <div className={cn("rounded-2xl border border-(--s-line) bg-(--s-surface)", open && "border-(--s-primary)", dragging && "shadow-(--s-shadow-hover)")}>
      <div className="flex items-center gap-1 p-1.5">
        {handle}
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-h-(--s-h-md) min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-xl px-1.5 text-start focus-visible:outline-2 focus-visible:outline-(--s-primary)"
        >
          <Icon aria-hidden className="size-4 shrink-0 text-(--s-subtle)" />
          <span className="min-w-0 flex-1">
            <b dir="auto" className="block truncate text-(length:--s-fs-md) font-semibold text-(--s-ink) [text-align:match-parent]">
              {title}
            </b>
            {note && <small className="block truncate text-xs text-(--s-faint)">{note}</small>}
          </span>
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-(--s-faint) transition-transform motion-reduce:transition-none", open && "rotate-180")} />
        </button>
        <IconButton disabled={disabled} onClick={onRemove} aria-label={removeLabel} title={removeLabel} className="text-(--s-subtle) hover:text-destructive">
          <Trash2 aria-hidden />
        </IconButton>
      </div>
      {open && <div className="flex flex-col gap-3.5 border-t border-(--s-line-soft) p-3.5">{children}</div>}
    </div>
  );
}

/** Links in their order: a drop-down's or a footer column's. */
function LinkList({ id, links, max, onChange }: { id: string; links: readonly ChromeLink[]; max: number; onChange: (links: ChromeLink[]) => void }) {
  const t = useTranslations("headerFooter.links");
  const locale = useLocale();
  const { disabled } = useChromeData();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      {links.length > 0 && (
        <SortableList
          id={id}
          className="gap-2"
          items={links}
          getId={(link) => link.id}
          disabled={disabled}
          handleLabel={(link) => t("drag", { name: chromeText(link.label, locale) })}
          onReorder={onChange}
          renderItem={(link, _index, { handle, isDragging }) => (
            <EntryRow
              handle={handle}
              dragging={isDragging}
              icon={Link2}
              title={chromeText(link.label, locale) || t("unnamed")}
              open={open === link.id}
              onToggle={() => setOpen(open === link.id ? null : link.id)}
              onRemove={() => onChange(withEntry(links, link.id, null))}
              removeLabel={t("remove", { name: chromeText(link.label, locale) })}
            >
              <LinkEditor link={link} onChange={(next) => onChange(withEntry(links, link.id, next))} />
            </EntryRow>
          )}
        />
      )}
      <SellerButton
        variant="mini"
        size="xs"
        className="self-start"
        disabled={disabled || links.length >= max}
        onClick={() => {
          const link = { id: newId(), href: "", label: {} };
          onChange([...links, link]);
          setOpen(link.id);
        }}
      >
        <Plus aria-hidden />
        {t("add")}
      </SellerButton>
    </div>
  );
}

function LinkEditor<T extends { href: string; label: ChromeLink["label"] }>({ link, onChange }: { link: T; onChange: (link: T) => void }) {
  const t = useTranslations("headerFooter.links");
  return (
    <>
      <LinkField href={link.href} onChange={(href, target, before) => onChange({ ...link, href, label: labelFor(link.label, before, target) })} />
      <TextsField label={t("name")} value={link.label} onChange={(label) => onChange({ ...link, label })} />
    </>
  );
}

const MENU_ICONS: Record<ChromeMenuItem["type"], LucideIcon> = { link: Link2, category: FolderTree, categories: FolderTree, brand: Tags, brands: Tags };

/** The header's menu: links, categories with their sub-categories and brands, in the seller's order. */
export function MenuEditor({ items, onChange }: { items: readonly ChromeMenuItem[]; onChange: (items: ChromeMenuItem[]) => void }) {
  const t = useTranslations("headerFooter.menu");
  const locale = useLocale();
  const { disabled, categories, brands } = useChromeData();
  const [open, setOpen] = useState<string | null>(null);
  const full = items.length >= MAX_MENU_ITEMS;
  const add = (item: ChromeMenuItem) => {
    onChange([...items, item]);
    setOpen(item.id);
  };
  const choices: { type: ChromeMenuItem["type"]; make: () => ChromeMenuItem; off?: boolean }[] = [
    { type: "link", make: () => ({ id: newId(), type: "link", href: "", label: {} }) },
    { type: "category", off: !categories.length, make: () => ({ id: newId(), type: "category", categoryId: categories[0]!.id, name: categories[0]!.name, open: true }) },
    { type: "categories", off: !categories.length, make: () => ({ id: newId(), type: "categories" }) },
    { type: "brand", off: !brands.length, make: () => ({ id: newId(), type: "brand", brandId: brands[0]!.id, name: brands[0]!.name }) },
    { type: "brands", off: !brands.length, make: () => ({ id: newId(), type: "brands" }) },
  ];
  const noteOf = (item: ChromeMenuItem) => (item.type === "link" && item.links?.length ? t("subLinks", { count: item.links.length }) : item.type === "category" && item.open ? t("withChildren") : t(`types.${item.type}`));

  return (
    <div className="flex flex-col gap-2.5">
      <SortableList
        id="header-menu"
        className="gap-2"
        items={items}
        getId={(item) => item.id}
        disabled={disabled}
        handleLabel={(item) => t("drag", { name: menuItemLabel(item, locale) })}
        onReorder={onChange}
        renderItem={(item, _index, { handle, isDragging }) => {
          const name = menuItemLabel(item, locale);
          const set = (next: ChromeMenuItem) => onChange(withEntry(items, item.id, next));
          return (
            <EntryRow
              handle={handle}
              dragging={isDragging}
              icon={MENU_ICONS[item.type]}
              title={name || t("unnamed")}
              note={noteOf(item)}
              open={open === item.id}
              onToggle={() => setOpen(open === item.id ? null : item.id)}
              onRemove={() => onChange(withEntry(items, item.id, null))}
              removeLabel={t("remove", { name })}
            >
              <MenuItemFields item={item} onChange={set} />
              <ToggleRow label={t("highlight")} hint={t("highlightHint")} checked={item.highlight === true} onChange={(highlight) => set({ ...item, highlight })} />
              {item.type === "link" && (
                <div className="flex flex-col gap-2 rounded-xl bg-(--s-surface-2) p-3">
                  <b className="text-[13px] font-bold text-(--s-text)">{t("dropdown")}</b>
                  <LinkList id={`sub-${item.id}`} links={item.links ?? []} max={MAX_SUB_LINKS} onChange={(links) => set({ ...item, links })} />
                </div>
              )}
            </EntryRow>
          );
        }}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SellerButton variant="outline" size="sm" className="self-start" disabled={disabled || full}>
            <Plus aria-hidden />
            {full ? t("full", { max: MAX_MENU_ITEMS }) : t("add")}
          </SellerButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          {choices.map(({ type, make, off }) => {
            const Icon = MENU_ICONS[type];
            return (
              <DropdownMenuItem key={type} disabled={off} onSelect={() => add(make())} className="items-start gap-2.5 py-2">
                <Icon aria-hidden className="mt-0.5" />
                <span>
                  <b className="block text-[13px] font-semibold">{t(`types.${type}`)}</b>
                  <small className="block text-xs text-muted-foreground">{t(off ? `empty.${type === "brand" || type === "brands" ? "brands" : "categories"}` : `hints.${type}`)}</small>
                </span>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function MenuItemFields({ item, onChange }: { item: ChromeMenuItem; onChange: (item: ChromeMenuItem) => void }) {
  const t = useTranslations("headerFooter.menu");
  const locale = useLocale();
  const { disabled, categories, brands } = useChromeData();
  if (item.type === "link") return <LinkEditor link={item} onChange={onChange} />;
  return (
    <>
      {item.type === "category" && (
        <>
          <Field label={t("types.category")} htmlFor={`cat-${item.id}`}>
            <NativeSelect
              id={`cat-${item.id}`}
              className="h-(--s-h-lg)"
              disabled={disabled}
              value={item.categoryId}
              onChange={(event) => {
                const category = categories.find((c) => c.id === event.target.value);
                if (category) onChange({ ...item, categoryId: category.id, name: category.name });
              }}
            >
              {!categories.some((c) => c.id === item.categoryId) && <option value={item.categoryId}>{t("deleted", { name: chromeText(item.name, locale) })}</option>}
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {categoryPath(category, categories, locale)}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <ToggleRow label={t("open")} hint={t("openHint")} checked={item.open === true} onChange={(open) => onChange({ ...item, open })} />
        </>
      )}
      {item.type === "brand" && (
        <Field label={t("types.brand")} htmlFor={`brand-${item.id}`}>
          <NativeSelect
            id={`brand-${item.id}`}
            className="h-(--s-h-lg)"
            disabled={disabled}
            value={item.brandId}
            onChange={(event) => {
              const brand = brands.find((b) => b.id === event.target.value);
              if (brand) onChange({ ...item, brandId: brand.id, name: brand.name });
            }}
          >
            {!brands.some((b) => b.id === item.brandId) && <option value={item.brandId}>{t("deleted", { name: chromeText(item.name, locale) })}</option>}
            {brands.map((brand) => (
              <option key={brand.id} value={brand.id}>
                {chromeText(brand.name, locale)}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <TextsField
        label={t("label")}
        hint={t("labelHint")}
        value={item.label}
        placeholder={{ ar: menuItemLabel({ ...item, label: undefined }, "ar"), en: menuItemLabel({ ...item, label: undefined }, "en") }}
        onChange={(label) => onChange({ ...item, label })}
      />
    </>
  );
}

const COLUMN_ICONS: Record<FooterColumnType, LucideIcon> = { links: Link2, categories: FolderTree, brands: Tags, contact: MessageCircle, text: Text };
/** Titles a new column starts with, saved in both languages. */
const COLUMN_TITLES: Record<FooterColumnType, { ar: string; en: string }> = {
  links: { ar: "روابط مهمة", en: "Quick links" },
  categories: { ar: "الأقسام", en: "Categories" },
  brands: { ar: "العلامات التجارية", en: "Brands" },
  contact: { ar: "تواصل معنا", en: "Contact us" },
  text: { ar: "عن المتجر", en: "About us" },
};

/** The footer's columns. */
export function ColumnsEditor({ columns, onChange }: { columns: readonly FooterColumn[]; onChange: (columns: FooterColumn[]) => void }) {
  const t = useTranslations("headerFooter.columns");
  const locale = useLocale();
  const { disabled, categories, brands } = useChromeData();
  const [open, setOpen] = useState<string | null>(null);
  const full = columns.length >= MAX_FOOTER_COLUMNS;
  const empty: Partial<Record<FooterColumnType, boolean>> = { categories: !categories.length, brands: !brands.length };
  return (
    <div className="flex flex-col gap-2.5">
      <SortableList
        id="footer-columns"
        className="gap-2"
        items={columns}
        getId={(column) => column.id}
        disabled={disabled}
        handleLabel={(column) => t("drag", { name: chromeText(column.title, locale) })}
        onReorder={onChange}
        renderItem={(column, _index, { handle, isDragging }) => {
          const name = chromeText(column.title, locale);
          const set = (patch: Partial<FooterColumn>) => onChange(withEntry(columns, column.id, { ...column, ...patch }));
          return (
            <EntryRow
              handle={handle}
              dragging={isDragging}
              icon={COLUMN_ICONS[column.type]}
              title={name || t("unnamed")}
              note={column.type === "links" ? t("linkCount", { count: column.links?.length ?? 0 }) : t(`types.${column.type}`)}
              open={open === column.id}
              onToggle={() => setOpen(open === column.id ? null : column.id)}
              onRemove={() => onChange(withEntry(columns, column.id, null))}
              removeLabel={t("remove", { name })}
            >
              <TextsField label={t("title")} value={column.title} maxLength={60} onChange={(title) => set({ title })} />
              {column.type === "links" && <LinkList id={`column-${column.id}`} links={column.links ?? []} max={MAX_COLUMN_LINKS} onChange={(links) => set({ links })} />}
              {column.type === "text" && <TextsField long label={t("text")} value={column.text} maxLength={600} onChange={(text) => set({ text })} />}
              {(column.type === "categories" || column.type === "brands") && (
                <CountField label={t("limit")} value={column.limit ?? COLUMN_LIMIT.default} onChange={(limit) => set({ limit })} />
              )}
              {column.type === "contact" && <p className="text-pretty text-xs text-(--s-faint)">{t("contactHint")}</p>}
            </EntryRow>
          );
        }}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <SellerButton variant="outline" size="sm" className="self-start" disabled={disabled || full}>
            <Plus aria-hidden />
            {full ? t("full", { max: MAX_FOOTER_COLUMNS }) : t("add")}
          </SellerButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          {(Object.keys(COLUMN_ICONS) as FooterColumnType[]).map((type) => {
            const Icon = COLUMN_ICONS[type];
            return (
              <DropdownMenuItem
                key={type}
                disabled={empty[type]}
                onSelect={() => {
                  const column: FooterColumn = { id: newId(), type, title: COLUMN_TITLES[type] };
                  onChange([...columns, column]);
                  setOpen(column.id);
                }}
              >
                <Icon aria-hidden />
                {t(`types.${type}`)}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** How many rows a list column shows. */
function CountField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const { disabled } = useChromeData();
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-[13px] font-semibold text-(--s-text)">
        <Columns3 aria-hidden className="size-4 text-(--s-subtle)" />
        {label}
      </span>
      <NativeSelect aria-label={label} className="h-(--s-h-md) w-24" disabled={disabled} value={value} onChange={(event) => onChange(Number(event.target.value))}>
        {Array.from({ length: COLUMN_LIMIT.max }, (_, i) => i + COLUMN_LIMIT.min).map((count) => (
          <option key={count} value={count}>
            {count}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
