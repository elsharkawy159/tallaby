"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CircleAlert } from "lucide-react";
import { isTemplatePage } from "@workspace/store-sections";
import { Input } from "@workspace/ui/components/input";
import type { EditorCategory, EditorProduct } from "../../editor.dto";
import { BUILT_IN_PAGE_NAMES, missingBuiltInPages } from "../../lib/editor-pages.lib";
import { categoryLabels } from "../../lib/editor.lib";
import { buildLinkUrl, emptyLinkTarget, LINK_KINDS, MAX_LINK_LENGTH, parseLinkTarget, type LinkKind, type LinkTarget } from "../../lib/link-target.lib";
import type { EditorPage } from "../../state/editor.store";

/** The site's pages, for the link picker's "A page" choice (the sidebar provides them). */
const LinkPages = createContext<readonly EditorPage[]>([]);
export function LinkPagesProvider({ pages, children }: { pages: readonly EditorPage[]; children: ReactNode }) {
  return <LinkPages.Provider value={pages}>{children}</LinkPages.Provider>;
}

const SELECT_CLASS =
  "h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const GROUPS: readonly { key: "store" | "contact" | "other"; kinds: readonly LinkKind[] }[] = [
  { key: "store", kinds: ["home", "shop", "product", "category", "page"] },
  { key: "contact", kinds: ["whatsapp", "phone", "email"] },
  { key: "other", kinds: ["web"] },
];

const pageName = (name: { ar?: string; en?: string }, locale: string) => (locale === "en" ? name.en || name.ar : name.ar || name.en) || "";

/** Pages a link can open: the store's own (not Home, not the product page) and the built-in ones it hasn't made yet. */
function linkablePages(pages: readonly EditorPage[], locale: string): { slug: string; label: string }[] {
  const own = pages.filter((page) => !page.isHome && !isTemplatePage(page)).map((page) => ({ slug: page.slug, label: pageName(page.name, locale) || page.slug }));
  const builtIn = missingBuiltInPages(pages).map((slug) => ({ slug, label: pageName(BUILT_IN_PAGE_NAMES[slug], locale) }));
  return [...own, ...builtIn];
}

/** The text a typed choice shows in its box. */
function draftText(target: LinkTarget): string {
  switch (target.kind) {
    case "whatsapp":
    case "phone":
      return target.phone;
    case "email":
      return target.email;
    case "web":
      return target.url;
    default:
      return "";
  }
}

type Draft = { target: LinkTarget; text: string; written: string };

/**
 * Where a button or link goes (a `url` field): the seller picks a place
 * (a product, a category, a page, Home, all products, WhatsApp, a call, an
 * email) or types a web address. The value stays one plain link string, so
 * links saved before keep working; a link it can't name shows as a web address.
 */
export function LinkField({
  id,
  value,
  onChange,
  uiLocale,
  catalog,
  kinds = LINK_KINDS,
  placeholder,
  maxLength = MAX_LINK_LENGTH,
}: {
  id: string;
  value: unknown;
  onChange: (value: string) => void;
  uiLocale: string;
  catalog: { products: readonly EditorProduct[]; categories: readonly EditorCategory[] };
  /** The choices offered (a Liquid setting has no phone or email). Web is always kept. */
  kinds?: readonly LinkKind[];
  placeholder?: string;
  maxLength?: number;
}) {
  const t = useTranslations("storeEditor.inspector");
  const tl = useTranslations("storeEditor.inspector.link");
  const pages = useContext(LinkPages);
  const stored = typeof value === "string" ? value : "";
  const offered = useMemo(() => new Set<LinkKind>([...kinds, "web"]), [kinds]);
  const httpOnly = !offered.has("phone") && !offered.has("email");
  const pageOptions = useMemo(() => linkablePages(pages, uiLocale), [pages, uiLocale]);
  const pageSlugs = useMemo(() => new Set(pageOptions.map((page) => page.slug)), [pageOptions]);

  const read = (url: string): Draft => {
    const parsed = parseLinkTarget(url, { pageSlugs });
    const target = offered.has(parsed.kind) ? parsed : ({ kind: "web", url: url.trim() } as const);
    return { target, text: draftText(target), written: url };
  };
  const [draft, setDraft] = useState<Draft>(() => read(stored));
  // An undo or another edit changed the value: show it (not the half-typed draft).
  if (stored !== draft.written) setDraft(read(stored));

  const write = (target: LinkTarget, text = draftText(target)) => {
    const url = buildLinkUrl(target, { httpOnly });
    // Only a whole, safe link is saved; an empty box clears it.
    const next = url ?? (text.trim() === "" && (target.kind === "web" || target.kind === "whatsapp" || target.kind === "phone" || target.kind === "email") ? "" : null);
    setDraft({ target, text, written: next ?? draft.written });
    if (next !== null && next !== stored) onChange(next);
  };

  const { target, text } = draft;
  const typed = target.kind === "whatsapp" || target.kind === "phone" || target.kind === "email" || target.kind === "web";
  const invalid = typed && text.trim() !== "" && buildLinkUrl(target, { httpOnly }) === null;
  const valueId = `${id}-value`;
  const errorId = `${id}-error`;

  const setTyped = (next: string) => {
    if (next.length > maxLength) return;
    switch (target.kind) {
      case "whatsapp":
      case "phone":
        return write({ kind: target.kind, phone: next }, next);
      case "email":
        return write({ kind: "email", email: next }, next);
      case "web":
        return write({ kind: "web", url: next }, next);
    }
  };

  const productLabel = (product: EditorProduct) => (uiLocale === "en" ? product.title.en : product.title.ar) || product.title.ar || product.title.en;
  const labels = target.kind === "category" ? categoryLabels(catalog.categories, uiLocale) : null;

  return (
    <div className="space-y-2">
      <select
        id={id}
        aria-label={tl("kindLabel")}
        className={SELECT_CLASS}
        value={target.kind}
        onChange={(e) => {
          const kind = e.target.value as LinkKind;
          const next = emptyLinkTarget(kind);
          // Home and all products are complete at once; the others wait for a pick or a typed value.
          if (kind === "home" || kind === "shop") write(next);
          else setDraft({ target: next, text: "", written: draft.written });
        }}
      >
        {GROUPS.map((group) => {
          const shown = group.kinds.filter((kind) => offered.has(kind));
          if (!shown.length) return null;
          return (
            <optgroup key={group.key} label={tl(`groups.${group.key}`)}>
              {shown.map((kind) => (
                <option key={kind} value={kind}>
                  {tl(`kinds.${kind}`)}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>

      {target.kind === "product" &&
        (catalog.products.length === 0 && !target.slug ? (
          <p className="text-xs text-muted-foreground">{tl("noProducts")}</p>
        ) : (
          <select id={valueId} aria-label={tl("pickProduct")} className={SELECT_CLASS} value={target.slug} onChange={(e) => write({ kind: "product", slug: e.target.value })}>
            <option value="">{t("chooseProduct")}</option>
            {target.slug && !catalog.products.some((p) => p.slug === target.slug) && <option value={target.slug}>{t("missingProduct")}</option>}
            {catalog.products.map((product) => (
              <option key={product.id} value={product.slug}>
                {productLabel(product)}
              </option>
            ))}
          </select>
        ))}

      {target.kind === "category" &&
        (catalog.categories.length === 0 && !target.categoryId ? (
          <p className="text-xs text-muted-foreground">{tl("noCategories")}</p>
        ) : (
          <select
            id={valueId}
            aria-label={tl("pickCategory")}
            className={SELECT_CLASS}
            value={target.categoryId}
            onChange={(e) => write({ kind: "category", categoryId: e.target.value })}
          >
            <option value="">{t("chooseCategory")}</option>
            {target.categoryId && !catalog.categories.some((c) => c.id === target.categoryId) && <option value={target.categoryId}>{t("missingCategory")}</option>}
            {catalog.categories.map((category) => (
              <option key={category.id} value={category.id}>
                {labels?.get(category.id)}
              </option>
            ))}
          </select>
        ))}

      {target.kind === "page" && (
        <select id={valueId} aria-label={tl("pickPage")} className={SELECT_CLASS} value={target.slug} onChange={(e) => write({ kind: "page", slug: e.target.value })}>
          <option value="">{tl("choosePage")}</option>
          {pageOptions.map((page) => (
            <option key={page.slug} value={page.slug}>
              {page.label}
            </option>
          ))}
        </select>
      )}

      {typed && (
        <Input
          id={valueId}
          dir="ltr"
          aria-label={tl(target.kind === "whatsapp" ? "whatsappNumber" : target.kind === "phone" ? "phoneNumber" : target.kind === "email" ? "emailAddress" : "webAddress")}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? errorId : undefined}
          type={target.kind === "email" ? "email" : target.kind === "web" ? "text" : "tel"}
          inputMode={target.kind === "email" ? "email" : target.kind === "web" ? "url" : "tel"}
          autoComplete="off"
          placeholder={target.kind === "web" ? (placeholder ?? "https://…") : target.kind === "email" ? "name@example.com" : "01012345678"}
          maxLength={maxLength}
          value={text}
          onChange={(e) => setTyped(e.target.value)}
        />
      )}
      {(target.kind === "whatsapp" || target.kind === "phone") && !invalid && <p className="text-xs text-muted-foreground">{tl("numberHint")}</p>}
      {invalid && (
        <p id={errorId} className="flex items-start gap-1.5 text-xs text-destructive">
          <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {tl(target.kind === "email" ? "invalidEmail" : target.kind === "web" ? "invalidWeb" : "invalidNumber")}
        </p>
      )}
    </div>
  );
}
