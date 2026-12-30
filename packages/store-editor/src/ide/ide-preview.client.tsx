"use client";

import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { CircleAlert, LoaderCircle, Monitor, Smartphone } from "lucide-react";
import type { SiteLocale } from "@workspace/store-sections";
import { startCodeActions } from "@workspace/store-sections/client";
import { DEMO_PRODUCT, collectCatalogQueries, storeSectionRegistry, type DataRecord, type NavPage, type ProductDetail, type RenderContext, type StoreProfile } from "@workspace/store-sections/render";
import { findCodeCard, productLists } from "@workspace/lib/store-sites/blocks";
import { fileTooLarge, limitIssues, type SiteDraft } from "@workspace/lib/store-sites/site-files";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { cn } from "@workspace/ui/lib/utils";
import type { CodeIssueView, CodePreviewInput, DrawnCodeView } from "../adapter.types";
import { CodePreviewProvider, renderCanvasCodeNode } from "../code/code-preview.client";
import { codeFileOf, readBlocks, readSettings } from "../code/code-file.lib";
import { DrawnCodeNode, isEmptyCode } from "../code/drawn-code.client";
import type { EditorErrorKey, EditorProduct } from "../editor.dto";
import { resolveCanvasCatalog } from "../lib/editor.lib";
import { SitePreview, type PreviewCatalog, type PreviewDevice } from "../preview/site-preview.client";
import type { CardPreviewInput, IdeAdapter, IdeSite } from "./ide-adapter.types";
import { isProductPage } from "./ide-paths.lib";
import type { IdeBuffer } from "./ide-sync.lib";
import { previewTarget, type LiveCode, type PreviewFile, type PreviewTarget } from "./preview-target.lib";

/** What the preview draws the store's sections with; it never changes while the editor is open. */
export type IdePreviewStore = {
  store: StoreProfile;
  catalog: PreviewCatalog;
  /** The pages the menus link to, by language. */
  pages: Record<SiteLocale, NavPage[]>;
  /** The product of the product page. */
  product: ProductDetail | null;
  locales: SiteLocale[];
  /** Class names defining the store font variables. */
  fontClassName: string;
  /** The Store banner of Website › Design, which wins in the home page's hero. */
  heroBanners: string[] | null;
  /** Visitors see the store app's download button in the footer (the preview doesn't draw it). */
  appInstall?: boolean;
};

/** Typing pauses this long before the text is drawn. */
const DELAY = 500;
const MAX_CARDS = 24;
/** The store's cart badge shows something, so a header can be styled with it. */
const SAMPLE_CART_COUNT = 2;

/** A store with no products still sees its card. */
const DEMO_LIST: EditorProduct[] = [
  {
    id: DEMO_PRODUCT.id,
    title: { ar: DEMO_PRODUCT.title, en: DEMO_PRODUCT.title },
    slug: DEMO_PRODUCT.slug,
    image: DEMO_PRODUCT.image,
    price: DEMO_PRODUCT.price,
    compareAtPrice: DEMO_PRODUCT.compareAtPrice ?? null,
    isFeatured: false,
    categoryId: "",
    inStock: true,
    createdAt: "",
    rating: null,
    sold90: 0,
    sold14: 0,
  },
];

/** The open file as it was when the typing last paused; another file at once. */
function useSettled(buffer: IdeBuffer | null): PreviewFile | null {
  // Only what is drawn: a new list of problems must not draw the file again (which would look for them again).
  const { id, kind, text } = buffer ?? {};
  const file = useMemo<PreviewFile | null>(() => (id !== undefined ? { id, kind: kind!, text: text! } : null), [id, kind, text]);
  const [settled, setSettled] = useState(file);
  const typing = settled !== null && file !== null && settled.id === file.id && settled.kind === file.kind && settled.text !== file.text;
  // Adjusted during render: only a change of text waits.
  if (!typing && settled !== file) setSettled(file);
  useEffect(() => {
    if (!typing) return;
    const timer = setTimeout(() => setSettled(file), DELAY);
    return () => clearTimeout(timer);
  }, [typing, file]);
  return typing ? settled : file;
}

/** One code element, or the product card of each product. */
type Drawn = { nodeId: string; css: string; code: DrawnCodeView | Record<string, DrawnCodeView>; unsaved?: LiveCode["unsaved"] };
type Request = LiveCode & { locale: SiteLocale; pageId?: string; productIds: string[] };
type Live = { drawn: Drawn | null; loading: boolean; error: EditorErrorKey | null };

/** The text of the open file in a request; none for settings and words, which are checked here. */
const openText = ({ file, unsaved }: LiveCode) => (!unsaved ? file : "css" in unsaved ? unsaved.css : "snippet" in unsaved ? unsaved.snippet.text : "");

const EMPTY: Live = { drawn: null, loading: false, error: null };
/** Drawings kept (the oldest goes first): going back to a file asks the host nothing. */
const MAX_KEPT = 40;
type Kept = { drawn: Drawn; issues: CodeIssueView[] };

/**
 * The host's cleaned drawing of one code element, for its newest text. Keeps
 * the last good one while a newer text is checked or has problems; an answer
 * that is no longer the newest is dropped. `revision`: another value draws it again.
 */
function useLiveCode(adapter: Pick<IdeAdapter, "previewCode" | "previewCard">, request: Request | null, revision: unknown, onChecked?: (text: string, issues: CodeIssueView[]) => void): Live {
  const [state, setState] = useState<Live & { key: string }>({ ...EMPTY, key: "" });
  const key = request ? JSON.stringify(request) : "";
  const kept = useRef<{ revision: unknown; adapter: unknown; drawings: Map<string, Kept> }>({ revision, adapter, drawings: new Map() });
  const latest = useRef({ request, onChecked });
  useEffect(() => {
    latest.current = { request, onChecked };
  });
  const drawnFor = useRef("");

  useEffect(() => {
    const current = latest.current.request;
    const setLive = (next: (prev: Live) => Live) => setState((prev) => ({ ...next(prev), key }));
    if (kept.current.revision !== revision || kept.current.adapter !== adapter) kept.current = { revision, adapter, drawings: new Map() };
    const { drawings } = kept.current;
    if (!current) {
      setLive(() => EMPTY);
      drawnFor.current = "";
      return;
    }
    const sameNode = drawnFor.current === current.nodeId;
    drawnFor.current = current.nodeId;
    // The host refuses such a file unread, without saying why.
    const text = openText(current);
    const tooLarge = fileTooLarge(text);
    if (tooLarge) {
      latest.current.onChecked?.(text, [tooLarge]);
      setLive((prev) => ({ drawn: sameNode ? prev.drawn : null, loading: false, error: null }));
      return;
    }
    const before = drawings.get(key);
    if (before) {
      latest.current.onChecked?.(text, before.issues);
      setLive(() => ({ drawn: before.drawn, loading: false, error: null }));
      return;
    }
    setLive((prev) => ({ drawn: sameNode ? prev.drawn : null, loading: true, error: null }));
    let active = true;
    void (async () => {
      const { kind, pageId, productIds, ...base } = current;
      const input = base satisfies Omit<CodePreviewInput, "pageId" | "productId">;
      const result = await (kind === "card" ? adapter.previewCard({ ...input, productIds } satisfies CardPreviewInput) : adapter.previewCode({ ...input, ...(pageId && { pageId }) })).catch(
        () => ({ success: false as const, error: "generic" as const }),
      );
      if (!active) return;
      if (!result.success) return setLive((prev) => ({ ...prev, loading: false, error: result.error }));
      const { data } = result;
      const { issues, css } = data;
      latest.current.onChecked?.(text, limitIssues(issues));
      const code = "cards" in data ? Object.fromEntries(Object.entries(data.cards).map(([id, html]) => [id, { html, tree: data.trees?.[id] }])) : { html: data.html, tree: data.tree };
      const drawn: Drawn = { nodeId: current.nodeId, css, code, unsaved: current.unsaved };
      if (!issues.length) {
        drawings.set(key, { drawn, issues: limitIssues(issues) });
        if (drawings.size > MAX_KEPT) drawings.delete(drawings.keys().next().value!);
      }
      setLive((prev) => ({ drawn: issues.length ? prev.drawn : drawn, loading: false, error: null }));
    })();
    return () => {
      active = false;
    };
  }, [adapter, key, revision]);

  const nodeId = request?.nodeId;
  return useMemo(() => {
    if (state.key === key) return state;
    // Another file was opened and the effect above hasn't run yet: it is on its way, never missing.
    return key ? { drawn: state.drawn?.nodeId === nodeId ? state.drawn : null, loading: true, error: null } : EMPTY;
  }, [state, key, nodeId]);
}

/** `own`: the code element of the open file, which only `node` draws. */
type Drawings = { node: Live; card: Live; own: string | null };
const DrawingsContext = createContext<Drawings>({ node: EMPTY, card: EMPTY, own: null });

/** A code element in the preview: only the host's cleaned HTML and scoped CSS ever go into the frame. */
function DrawnCode({ live, ctx, scope }: { live: Live; ctx: RenderContext; scope?: DataRecord }) {
  const t = useTranslations("storeEditor.code.canvas");
  const { drawn, loading } = live;
  const productId = scope?.kind === "productList" ? scope.record.id : "";
  const code = drawn && (typeof drawn.code.html === "string" ? (drawn.code as DrawnCodeView) : (drawn.code as Record<string, DrawnCodeView>)[productId]);
  if (!drawn || !code || isEmptyCode(code)) {
    return (
      <div aria-busy={loading} className="flex min-h-24 items-center justify-center rounded-(--sf-radius,12px) border border-dashed border-(--sf-line) p-4 text-center text-xs text-(--sf-muted)">
        {t(loading ? "loading" : drawn ? "empty" : "errorGeneric")}
      </div>
    );
  }
  return (
    <>
      {drawn.css && <style data-code-node-css={drawn.nodeId}>{drawn.css}</style>}
      <DrawnCodeNode nodeId={drawn.nodeId} code={code} ctx={ctx} scope={scope} />
    </>
  );
}

function LiveNode({ nodeId, ctx, scope, fallback }: { nodeId: string; ctx: RenderContext; scope?: DataRecord; fallback: React.ReactNode }) {
  const { node, card, own } = useContext(DrawingsContext);
  if (scope?.kind === "productList") return <DrawnCode live={card} ctx={ctx} scope={scope} />;
  return own === nodeId && (node.drawn || node.loading) ? <DrawnCode live={node} ctx={ctx} scope={scope} /> : fallback;
}

// The same function on every render, so a new drawing doesn't draw the whole page again.
const renderCodeNode: NonNullable<RenderContext["renderCodeNode"]> = (node, ctx, scope) =>
  scope?.kind === "productList" ? (
    <LiveNode key={node.id} nodeId={node.id} ctx={ctx} scope={scope} fallback={null} />
  ) : (
    <LiveNode key={node.id} nodeId={node.id} ctx={ctx} scope={scope} fallback={renderCanvasCodeNode(node, ctx, scope)} />
  );

/** Phone menus, panels and links to an id work as on the store; buying does nothing here. */
export const runCodeActions = (doc: Document) => startCodeActions(doc, { onProduct: async () => {}, cartCount: () => SAMPLE_CART_COUNT }).stop;

/** How wide a computer's page is drawn: the pane shows it smaller, never in the phone layout. */
const DESKTOP_WIDTH = 1280;

/** The desktop page at its real width, scaled down to fit its pane. A phone is drawn at its own size. */
export function Scaled({ device, children }: { device: PreviewDevice; children: React.ReactNode }) {
  const pane = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const element = pane.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, []);
  const scale = size && device === "desktop" ? Math.min(1, size.width / DESKTOP_WIDTH) : 1;
  return (
    <div ref={pane} dir="ltr" className="h-full overflow-hidden">
      <div style={scale < 1 ? { width: DESKTOP_WIDTH, height: size!.height / scale, transform: `scale(${scale})`, transformOrigin: "0 0" } : { height: "100%" }}>{children}</div>
    </div>
  );
}

type CanvasSource = { draft: SiteDraft; target: PreviewTarget; view: IdePreviewStore; adapter: Pick<IdeAdapter, "previewCode" | "previewCard">; locale: SiteLocale };

/** What a page is drawn with besides its sections: the products, and the host's drawings of the open code and the product card. */
export function useSiteDrawings({
  draft,
  target,
  view,
  adapter,
  locale,
  onChecked,
}: {
  draft: { pages: Parameters<typeof findCodeCard>[0]; theme?: SiteDraft["theme"] };
  target: Pick<PreviewTarget, "sections" | "live" | "page">;
  view: Pick<IdePreviewStore, "catalog" | "product">;
  adapter: CanvasSource["adapter"];
  locale: SiteLocale;
  onChecked?: (text: string, issues: CodeIssueView[]) => void;
}) {
  const catalog = useMemo(() => (view.catalog.products.length || target.live?.kind !== "card" ? view.catalog : { ...view.catalog, products: DEMO_LIST }), [view.catalog, target.live?.kind]);
  const product = target.page && isProductPage(target.page) ? (view.product ?? DEMO_PRODUCT) : undefined;

  // The code card in this page's product lists (or the card file itself), with the very products they show.
  const card = useMemo<LiveCode | null>(() => {
    if (target.live?.kind === "card") return target.live;
    const node = productLists({ sections: target.sections }).length ? findCodeCard(draft.pages).node : null;
    return node && { kind: "card", nodeId: node.id, file: codeFileOf(node.props), settings: readSettings(node.props.settings), blocks: readBlocks(node.props.blocks) };
  }, [target.live, target.sections, draft.pages]);
  const productIds = useMemo(() => {
    if (!card) return [];
    const resolved = resolveCanvasCatalog(collectCatalogQueries(target.sections, storeSectionRegistry, { product }), catalog, locale);
    // The host draws the demo product itself when it gets no other.
    return [...new Set(Object.values(resolved.products).flatMap((list) => list.map((p) => p.id)))].filter((id) => id !== DEMO_PRODUCT.id).slice(0, MAX_CARDS);
  }, [card, target.sections, catalog, locale, product]);

  const node = useLiveCode(adapter, target.live?.kind === "node" ? { ...target.live, locale, pageId: target.page?.id, productIds: [] } : null, draft.theme, onChecked);
  const cards = useLiveCode(adapter, card && { ...card, locale, productIds }, draft.theme, target.live?.kind === "card" ? onChecked : undefined);
  const own = target.live?.kind === "node" ? target.live.nodeId : null;
  const drawings = useMemo(() => ({ node, card: cards, own }), [node, cards, own]);
  const live = target.live?.kind === "card" ? cards : node;
  return useMemo(() => ({ catalog, product, drawings, live }), [catalog, product, drawings, live]);
}

/** The page itself, in its frame: the real section renderer, with code drawn only from the host's cleaned HTML. Not drawn again while the seller types. */
export const SiteCanvas = memo(function SiteCanvas({
  draft,
  target,
  view,
  adapter,
  locale,
  device,
  site,
  onDocument = runCodeActions,
}: CanvasSource & {
  device: PreviewDevice;
  site: Pick<ReturnType<typeof useSiteDrawings>, "catalog" | "product" | "drawings">;
  /** The frame's document once it is ready (the same function on every render); by default phone menus work in it. */
  onDocument?: (doc: Document) => () => void;
}) {
  const code = useMemo(() => ({ preview: adapter.previewCode }), [adapter]);
  return (
    <div className="ed-canvas min-h-0 flex-1 p-3">
      <CodePreviewProvider code={code} locale={locale} pageId={target.page?.id} unsaved={target.live && !target.alone ? site.drawings.node.drawn?.unsaved : undefined} revision={draft.theme}>
        <DrawingsContext.Provider value={site.drawings}>
          <Scaled device={device}>
            <SitePreview
              className="h-full"
              store={view.store}
              catalog={site.catalog}
              sections={target.sections}
              header={target.header}
              footer={target.footer}
              theme={target.theme}
              designSystem={target.designSystem}
              locale={locale}
              defaultLocale={draft.defaultLocale}
              device={device}
              fontClassName={view.fontClassName}
              translated={view.locales.length > 1}
              product={site.product}
              pages={view.pages[locale]}
              renderCodeNode={renderCodeNode}
              focusSectionId={target.focusSectionId}
              onDocument={onDocument}
              bottomNav={!target.alone}
              layout={!target.alone}
              pageKind={target.page?.kind}
            />
          </Scaled>
        </DrawingsContext.Provider>
      </CodePreviewProvider>
    </div>
  );
});

/**
 * A read-only preview of the store's own draft outside the editors (the
 * Website pages): `SitePreview` with the store's code sections and code product
 * card drawn by the host, as the Code Editor's preview draws them.
 */
export function CodeSitePreview({
  adapter,
  pageId,
  onDocument = runCodeActions,
  ...props
}: Omit<ComponentProps<typeof SitePreview>, "renderCodeNode"> & {
  /** The host's drawings (stable between renders). */
  adapter: CanvasSource["adapter"];
  /** The page drawn, for code that shows the product page's product. */
  pageId?: string;
}) {
  const { sections, catalog, locale, product } = props;
  const draft = useMemo(() => ({ pages: [{ content: { sections } }] }), [sections]);
  const target = useMemo(() => ({ sections, live: null, page: null }), [sections]);
  const view = useMemo(() => ({ catalog, product: product ?? null }), [catalog, product]);
  const { drawings } = useSiteDrawings({ draft, target, view, adapter, locale });
  const code = useMemo(() => ({ preview: adapter.previewCode }), [adapter]);
  return (
    <CodePreviewProvider code={code} locale={locale} pageId={pageId} productId={product?.id}>
      <DrawingsContext.Provider value={drawings}>
        <SitePreview {...props} renderCodeNode={renderCodeNode} onDocument={onDocument} />
      </DrawingsContext.Provider>
    </CodePreviewProvider>
  );
}

export const firstDevice = (): PreviewDevice => (window.matchMedia("(max-width: 767.98px)").matches ? "mobile" : "desktop");

/** Over the page: computer or phone, the language, and what the preview is doing. */
export function PreviewBar({
  device,
  onDevice,
  locales,
  locale,
  onLocale,
  children,
}: {
  device: PreviewDevice;
  onDevice: (device: PreviewDevice) => void;
  locales: readonly SiteLocale[];
  locale: SiteLocale;
  onLocale: (locale: SiteLocale) => void;
  children?: React.ReactNode;
}) {
  const t = useTranslations("storeEditor");
  return (
    <div className="flex h-10 shrink-0 items-center gap-1.5 border-b border-(--s-field) bg-(--s-surface) px-2.5">
      <div role="group" aria-label={t("device")} className="flex items-center gap-0.5 rounded-[10px] bg-(--s-fill) p-0.5">
        {([["desktop", Monitor], ["mobile", Smartphone]] as const).map(([value, Icon]) => (
          <Tooltip key={value}>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-pressed={device === value}
                aria-label={t(`devices.${value}`)}
                onClick={() => onDevice(value)}
                className={cn("grid h-7 w-8 place-items-center rounded-lg text-(--s-subtle) transition-colors hover:text-(--s-ink)", device === value && "bg-(--s-surface) text-(--s-ink) shadow-sm")}
              >
                <Icon className="size-[15px]" aria-hidden />
              </button>
            </TooltipTrigger>
            <TooltipContent>{t(`devices.${value}`)}</TooltipContent>
          </Tooltip>
        ))}
      </div>
      <LanguageSwitch locales={locales} locale={locale} onLocale={onLocale} />
      {children}
    </div>
  );
}

/** Which language of the store is drawn or edited; nothing with one language. */
export function LanguageSwitch({ locales, locale, onLocale }: { locales: readonly SiteLocale[]; locale: SiteLocale; onLocale: (locale: SiteLocale) => void }) {
  const t = useTranslations("storeEditor");
  if (locales.length < 2) return null;
  return (
    <div role="group" aria-label={t("editingLanguage")} className="flex items-center gap-0.5 rounded-[10px] bg-(--s-fill) p-0.5">
      {locales.map((value) => (
        <button
          key={value}
          type="button"
          aria-pressed={locale === value}
          onClick={() => onLocale(value)}
          className={cn("h-7 rounded-lg px-2 font-montserrat text-[11px] font-bold uppercase text-(--s-subtle) transition-colors hover:text-(--s-ink)", locale === value && "bg-(--s-surface) text-(--s-ink) shadow-sm")}
        >
          {value}
        </button>
      ))}
    </div>
  );
}

export function IdePreview({
  site,
  buffer: current,
  view,
  adapter,
  onChecked,
}: {
  site: IdeSite;
  buffer: IdeBuffer | null;
  view: IdePreviewStore;
  adapter: IdeAdapter;
  /** Problems the host found in this text of the open file. */
  onChecked: (id: string, text: string, issues: CodeIssueView[]) => void;
}) {
  const t = useTranslations("storeEditor.ide.preview");
  const tEditor = useTranslations("storeEditor");
  const [device, setDevice] = useState<PreviewDevice>(firstDevice);
  const [locale, setLocale] = useState<SiteLocale>(site.draft.defaultLocale);
  const { draft } = site;
  const buffer = useSettled(current);
  const target = useMemo(() => previewTarget(draft, buffer, view.heroBanners), [draft, buffer, view.heroBanners]);

  const id = buffer?.id;
  const isJson = buffer?.kind === "json";
  const checked = useCallback((text: string, issues: CodeIssueView[]) => id && !isJson && onChecked(id, text, issues), [id, isJson, onChecked]);
  const source = { draft, target, view, adapter, locale };
  const drawn = useSiteDrawings({ ...source, onChecked: checked });

  // Problems of a JSON file are found here, in the browser.
  const jsonText = buffer?.kind === "json" ? buffer.text : null;
  useEffect(() => {
    if (id && jsonText !== null) onChecked(id, jsonText, target.issues);
  }, [id, jsonText, target.issues, onChecked]);

  const { live } = drawn;
  const problems = (current?.issues.length ?? 0) > 0;
  const status = live.loading ? "loading" : live.error ? "error" : target.stale || (target.live && problems) ? "stale" : null;

  return (
    <section aria-label={t("label")} className="flex h-full min-h-0 min-w-0 flex-col">
      <PreviewBar device={device} onDevice={setDevice} locales={view.locales} locale={locale} onLocale={setLocale}>
        <p role="status" className="ms-auto flex min-w-0 items-center gap-1.5 text-xs text-(--s-subtle)">
          {status === "loading" && <LoaderCircle className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />}
          {(status === "stale" || status === "error") && <CircleAlert className="size-3.5 shrink-0 text-accent-ink" aria-hidden />}
          {status && <span className="truncate">{status === "error" && live.error ? tEditor(`errors.${live.error}`) : t(status)}</span>}
        </p>
      </PreviewBar>
      <SiteCanvas {...source} device={device} site={drawn} />
    </section>
  );
}
