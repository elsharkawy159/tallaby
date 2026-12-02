"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { codeSection } from "@workspace/lib/store-sites/blocks";
import type { DesignSystem, SiteLocale } from "@workspace/store-sections";
import {
  CLASSIC_TOKENS,
  PageStyles,
  SITE_ROOT_CLASS,
  SectionRenderer,
  SiteTheme,
  designSystemToTokens,
  storeSectionRegistry,
  type RenderContext,
  type StoreProfile,
} from "@workspace/store-sections/render";
import type { CodeImportSection } from "../adapter.types";
import { previewRenderContext, syncStyles } from "../preview/site-preview.client";

/** What the preview needs of the store to look like it. */
export type PasteSite = {
  store: StoreProfile;
  designSystem: DesignSystem;
  defaultLocale: SiteLocale;
  /** Class names defining the store's font variables. */
  fontClassName?: string;
};

export type PreviewWidth = "phone" | "desktop";
const WIDTH: Record<PreviewWidth, number> = { phone: 390, desktop: 1280 };

/**
 * The chosen parts of a pasted page as the store will show them: the store's
 * theme and fonts, in a frame of the real width scaled to fit. Only the host's
 * cleaned HTML and scoped CSS are drawn, through the same section renderer as
 * the canvas. The frame is sandboxed without scripts or forms, and links don't
 * work.
 */
export function ImportPreview({
  sections,
  site,
  locale,
  width,
  title,
}: {
  sections: readonly CodeImportSection[];
  site: PasteSite;
  locale: SiteLocale;
  width: PreviewWidth;
  title: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!box.current) return;
    const observer = new ResizeObserver(([entry]) => entry && setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    doc.open();
    doc.write("<!doctype html><html><head><meta name='viewport' content='width=device-width, initial-scale=1'></head><body></body></html>");
    doc.close();
    syncStyles(doc);
    const observer = new MutationObserver(() => syncStyles(doc));
    observer.observe(document.head, { childList: true });
    // The questions of a FAQ still open; links and buttons go nowhere.
    const block = (event: Event) => {
      if ((event.target as Element | null)?.closest?.("a")) event.preventDefault();
    };
    doc.addEventListener("click", block, true);
    setBody(doc.body);
    return () => {
      observer.disconnect();
      doc.removeEventListener("click", block, true);
    };
  }, []);

  const dir = locale === "ar" ? "rtl" : "ltr";
  useEffect(() => {
    if (!body) return;
    body.ownerDocument.documentElement.lang = locale;
    body.ownerDocument.documentElement.dir = dir;
  }, [body, locale, dir]);

  const { instances, ctx } = useMemo(() => {
    const previews = new Map(sections.map((s) => [s.nodeId, s.preview]));
    const instances = sections.map((section) => {
      let n = 0;
      const instance = codeSection({}, () => `${section.nodeId}-${n++}`);
      return { ...instance, componentTree: instance.componentTree!.map((root) => ({ ...root, children: root.children.map((code) => ({ ...code, id: section.nodeId })) })) };
    });
    const ctx: RenderContext = {
      ...previewRenderContext({ sections: [], catalog: { products: [], categories: [] }, locale, store: site.store, addToCartLabel: "" }),
      reveal: false,
      renderCodeNode: (node) => {
        const preview = previews.get(node.id);
        if (!preview) return null;
        return (
          <>
            {preview.css ? <style>{preview.css}</style> : null}
            {/* Cleaned on the server (the same cleaner as the live store); never built or changed here. */}
            <div data-node-id={node.id} className="code-node" dangerouslySetInnerHTML={{ __html: preview.html }} />
          </>
        );
      },
    };
    return { instances, ctx };
  }, [sections, locale, site.store]);

  const scale = size.width ? Math.min(1, size.width / WIDTH[width]) : 1;
  return (
    <div ref={box} className="relative size-full overflow-hidden" dir="ltr">
      <iframe
        ref={frame}
        title={title}
        sandbox="allow-same-origin"
        className="absolute top-0 block border-0 bg-white"
        style={{
          width: WIDTH[width],
          height: size.height / scale,
          left: Math.max(0, (size.width - WIDTH[width] * scale) / 2),
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      />
      {body &&
        createPortal(
          <div
            className={`${SITE_ROOT_CLASS} ${site.fontClassName ?? ""} min-h-screen`}
            style={{
              // Inline beats SiteTheme's stylesheet, so the store's tokens are merged here (as on the canvas).
              ...({ ...CLASSIC_TOKENS, ...designSystemToTokens(site.designSystem, { locale }) } as CSSProperties),
              background: "var(--sf-paper)",
              color: "var(--sf-ink)",
              fontFamily: "var(--sf-font-body, var(--font-storefront)), system-ui, sans-serif",
            }}
            dir={dir}
          >
            <SiteTheme designSystem={site.designSystem} locale={locale} />
            <style>{`.${SITE_ROOT_CLASS} :where(h1,h2,h3,h4){font-family:var(--sf-font-heading,var(--sf-font-body,var(--font-storefront))),system-ui,sans-serif}.${SITE_ROOT_CLASS} a{cursor:default}`}</style>
            <PageStyles sections={instances} mode="public" />
            {instances.map((instance) => (
              <SectionRenderer key={instance.id} instance={instance} registry={storeSectionRegistry} ctx={ctx} defaultLocale={site.defaultLocale} />
            ))}
          </div>,
          body,
        )}
    </div>
  );
}
