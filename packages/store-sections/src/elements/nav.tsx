/**
 * The drop-down menu item and the footer column of the seller's header and
 * footer settings (ROADMAP.md F-134, `config/chrome-draw.ts`). Server
 * components, no script: a drop-down opens on hover or keyboard focus, an
 * accordion is a `<details>` (phone menu, sub-categories) or a checkbox (a
 * footer column, which is always open from 768px up).
 */
import { Fragment, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { ComponentNode } from "../config/schema";
import { relabel } from "../config/mobile-menu";
import { ctxText } from "../core/copy";
import { safeHref } from "../core/links";
import type { BrandSummary, CategorySummary, RenderContext } from "../core/types";
import { SmartLink, cn } from "../sections/_primitives";
import { storeContact } from "./store-contact";

export type NavEntry = { id: string; label: string; href: string; image?: string | null; children: NavEntry[] };
type Entry = NavEntry;
type Draw = (node: ComponentNode) => ReactNode;

const str = (value: unknown) => (typeof value === "string" ? value : "");
/** Levels shown below a menu item. */
const MAX_LEVELS = 3;
const MAX_ENTRIES = 60;

const brandEntry = (brand: BrandSummary): Entry => ({
  id: brand.id,
  label: brand.name,
  href: brand.href ?? `/products?brand=${encodeURIComponent(brand.id)}`,
  image: brand.logo,
  children: [],
});

function categoryEntry(category: CategorySummary, all: readonly CategorySummary[], levels: number): Entry {
  return {
    id: category.id,
    label: category.name,
    href: category.href,
    children: levels > 0 ? all.filter((child) => child.parentKey === category.key).map((child) => categoryEntry(child, all, levels - 1)) : [],
  };
}

/** What a menu item shows now: its name, its link and what is inside it. Null when the store no longer has it. */
export function navEntry(node: ComponentNode, ctx: RenderContext): Entry | null {
  const { props } = node;
  const [trigger, ...links] = node.children;
  const own = str(props.label);
  const named = (entry: Entry): Entry => ({ ...entry, label: own || entry.label });
  const categories = ctx.catalog.categories ?? [];
  const brands = ctx.catalog.brands ?? [];
  switch (props.kind) {
    case "category": {
      const category = categories.find((c) => c.id === props.ref);
      return category ? named(categoryEntry(category, categories, props.open === true ? MAX_LEVELS - 1 : 0)) : null;
    }
    case "brand": {
      const brand = brands.find((b) => b.id === props.ref);
      return brand ? named(brandEntry(brand)) : null;
    }
    case "categories": {
      const top = categories.filter((c) => !c.parentKey).slice(0, MAX_ENTRIES);
      return top.length ? named({ id: node.id, label: ctxText(ctx, "menuCategories"), href: "/products", children: top.map((c) => categoryEntry(c, categories, MAX_LEVELS - 1)) }) : null;
    }
    case "brands":
      return brands.length ? named({ id: node.id, label: ctxText(ctx, "menuBrands"), href: "/brands", children: brands.slice(0, MAX_ENTRIES).map(brandEntry) }) : null;
    case "links":
      return trigger
        ? { id: node.id, label: own || textOf(trigger), href: str(trigger.props.href), children: links.map((link) => ({ id: link.id, label: textOf(link), href: str(link.props.href), children: [] })) }
        : null;
    default:
      return null;
  }
}

function textOf(node: ComponentNode): string {
  if (typeof node.props.text === "string" && node.props.text) return node.props.text;
  for (const child of node.children) {
    const text = textOf(child);
    if (text) return text;
  }
  return "";
}

/** The bar's link with this entry's name and address, in the theme's own look. */
const triggerOf = (node: ComponentNode, entry: Entry): ComponentNode | null => {
  const trigger = node.children[0];
  return trigger ? relabel({ ...trigger, props: { ...trigger.props, href: entry.href } }, entry.label) : null;
};

const SUMMARY = "flex cursor-pointer list-none items-center justify-between gap-3 text-start [&::-webkit-details-marker]:hidden";

/** Entries as rows; one with children opens in place, with a link to all of it first. */
function Rows({ entries, ctx, row, inner }: { entries: readonly Entry[]; ctx: RenderContext; row: string; inner: string }) {
  return entries.map((entry) =>
    entry.children.length ? (
      <details key={entry.id} className="[&[open]>summary>svg]:rotate-180">
        <summary className={cn(SUMMARY, row)}>
          {entry.label}
          <ChevronDown className="size-4 shrink-0 opacity-60 transition-transform motion-reduce:transition-none" aria-hidden />
        </summary>
        <div className={inner}>
          <SmartLink ctx={ctx} href={entry.href} className={cn(row, "font-semibold")}>
            {ctxText(ctx, "menuAll", { name: entry.label })}
          </SmartLink>
          <Rows entries={entry.children} ctx={ctx} row={row} inner={inner} />
        </div>
      </details>
    ) : (
      <SmartLink key={entry.id} ctx={ctx} href={entry.href} className={row}>
        <EntryLogo entry={entry} ctx={ctx} />
        {entry.label}
      </SmartLink>
    ),
  );
}

function EntryLogo({ entry, ctx }: { entry: Entry; ctx: RenderContext }) {
  const url = entry.image ? ctx.imageUrl(entry.image) : null;
  // eslint-disable-next-line @next/next/no-img-element -- shared by both apps; no next/image here
  return url ? <img src={url} alt="" aria-hidden className="size-7 shrink-0 rounded-md bg-white object-contain" loading="lazy" decoding="async" /> : null;
}

const PANEL_ROW = "flex min-h-9 items-center gap-2.5 rounded-md px-3 py-1.5 text-sm hover:bg-(--sf-shelf)";
/** Hidden until the item is hovered or a key moves focus into it; stays a moment so the pointer can reach it. */
const PANEL =
  "invisible absolute z-50 pt-2 opacity-0 transition-[opacity,visibility] delay-150 duration-150 group-hover/nav:visible group-hover/nav:opacity-100 group-hover/nav:delay-0 group-has-[:focus-visible]/nav:visible group-has-[:focus-visible]/nav:opacity-100 group-has-[:focus-visible]/nav:delay-0 motion-reduce:transition-none";
const PANEL_BOX = "border border-(--sf-line) bg-(--sf-paper) text-start font-normal text-(--sf-ink) shadow-[0_16px_40px_rgb(0_0_0/0.14)]";

export function NavItemElement({ node, attrs, ctx, draw }: { node: ComponentNode; attrs: Record<string, string>; ctx: RenderContext; draw: Draw }) {
  const entry = navEntry(node, ctx);
  const trigger = entry && triggerOf(node, entry);
  if (!entry || !trigger) return null;

  // The phone menu: a row like its other links, opening in place.
  if (node.props.sheet === true) {
    return entry.children.length ? (
      <Rows entries={[{ ...entry, id: node.id }]} ctx={ctx} row="flex min-h-12 w-full items-center gap-2.5 border-b border-(--sf-line)" inner="ps-4 text-[0.94em]" />
    ) : (
      <SmartLink ctx={ctx} href={entry.href} className="block">
        {entry.label}
      </SmartLink>
    );
  }
  if (!entry.children.length) return draw(trigger);

  const columns = node.props.panel === "columns";
  // A pill-shaped link has room of its own at its end: the arrow sits inside it.
  const padded = Number((trigger.style as { paddingEnd?: unknown } | undefined)?.paddingEnd) > 8;
  return (
    <div {...attrs} className={cn("group/nav flex shrink-0 items-center gap-1", !columns && "relative")}>
      {draw(trigger)}
      <ChevronDown className={cn("size-3.5 shrink-0 opacity-60 transition-transform group-hover/nav:rotate-180 motion-reduce:transition-none", padded && "-ms-3.5")} aria-hidden />
      {columns ? (
        // The whole header's width: the section is the nearest positioned box.
        <div className={cn(PANEL, "inset-x-0 top-full pt-0!")}>
          <div className={cn(PANEL_BOX, "max-h-[70vh] overflow-y-auto border-x-0")}>
            <div className="mx-auto grid w-full max-w-(--sf-max-width,1280px) grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-x-8 gap-y-6 px-[clamp(16px,4vw,48px)] py-7">
              {entry.children.map((group) => (
                <div key={group.id} className="min-w-0 text-sm">
                  <SmartLink ctx={ctx} href={group.href} className="flex items-center gap-2.5 py-1 font-semibold hover:text-(--sf-brand)">
                    <EntryLogo entry={group} ctx={ctx} />
                    {group.label}
                  </SmartLink>
                  {group.children.map((child) => (
                    <SmartLink key={child.id} ctx={ctx} href={child.href} className="block py-1 text-(--sf-muted) hover:text-(--sf-ink)">
                      {child.label}
                    </SmartLink>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className={cn(PANEL, "start-0 top-full")}>
          <div className={cn(PANEL_BOX, "max-h-[70vh] w-max min-w-52 max-w-72 overflow-y-auto rounded-(--sf-radius,12px) p-1.5")}>
            <Rows entries={entry.children} ctx={ctx} row={PANEL_ROW} inner="ps-3" />
          </div>
        </div>
      )}
    </div>
  );
}

/** The links of a footer column: the seller's own, the store's categories or brands, or its contact details. */
export function columnBody(node: ComponentNode, ctx: RenderContext): ComponentNode[] {
  const [, ...body] = node.children;
  const { source } = node.props;
  if (source === "links" || source === "text") return body;
  const stencil = body[0];
  if (!stencil) return [];
  const like = (key: string, href: string, label: string): ComponentNode => {
    const link = relabel({ ...stencil, props: { ...stencil.props, href } }, label);
    // The ids stay the stencil's, so its styles reach every copy; React needs its own key.
    return { ...link, props: { ...link.props, navKey: key } };
  };
  const limit = typeof node.props.limit === "number" ? node.props.limit : 6;
  if (source === "categories") {
    return (ctx.catalog.categories ?? [])
      .filter((c) => !c.parentKey)
      .slice(0, limit)
      .map((c) => like(c.id, c.href, c.name));
  }
  if (source === "brands") return (ctx.catalog.brands ?? []).slice(0, limit).map((b) => like(b.id, brandEntry(b).href, b.name));
  if (source !== "contact") return [];
  const { phone, whatsapp, whatsappNumber, email } = storeContact(ctx);
  const address = ctx.store.contact?.address?.trim();
  return [
    ...(phone ? [like("phone", `tel:${phone.replace(/[^\d+]/g, "")}`, phone)] : []),
    ...(whatsapp ? [like("whatsapp", whatsapp, `${ctxText(ctx, "whatsappChat")}${whatsappNumber && whatsappNumber !== phone ? ` ${whatsappNumber}` : ""}`)] : []),
    ...(email ? [like("email", `mailto:${email}`, email)] : []),
    ...(address ? [like("address", `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`, address)] : []),
  ].filter((link) => safeHref(link.props.href));
}

export function NavColumnElement({ node, attrs, ctx, draw }: { node: ComponentNode; attrs: Record<string, string>; ctx: RenderContext; draw: Draw }) {
  const [title] = node.children;
  const body = columnBody(node, ctx);
  // Nothing to list (no brands yet): no empty title either.
  if (!title || !body.length) return null;
  const links = body.map((child) => <Fragment key={str(child.props.navKey) || child.id}>{draw(child)}</Fragment>);
  if (node.props.collapse !== true) {
    return (
      <div {...attrs} className="flex min-w-0 flex-col">
        {draw(title)}
        {links}
      </div>
    );
  }
  const id = `sf-col-${node.id.replace(/[^\w-]/g, "")}`;
  return (
    <div {...attrs} className="relative flex min-w-0 flex-col max-md:border-b max-md:border-current/15">
      <input id={id} type="checkbox" className="peer absolute start-0 top-3 size-px opacity-0 md:hidden" aria-label={textOf(title)} />
      <label
        htmlFor={id}
        className="flex cursor-pointer items-center justify-between gap-3 rounded-sm peer-checked:[&>svg]:rotate-180 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 max-md:min-h-12 max-md:[&>*]:mb-0! md:pointer-events-none"
      >
        {draw(title)}
        <ChevronDown className="size-4 shrink-0 opacity-70 transition-transform motion-reduce:transition-none md:hidden" aria-hidden />
      </label>
      <div className="flex-col gap-[inherit] max-md:hidden max-md:pb-4 max-md:peer-checked:flex md:flex">{links}</div>
    </div>
  );
}

