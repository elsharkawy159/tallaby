"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import type { SiteLocale } from "@workspace/store-sections";
import type { SiteDraft, SiteDraftPage } from "@workspace/lib/store-sites/site-files";
import { PreviewBar, SiteCanvas, firstDevice, runCodeActions, useSiteDrawings, type IdePreviewStore } from "../ide/ide-preview.client";
import type { IdeAdapter } from "../ide/ide-adapter.types";
import { pageTarget } from "../ide/preview-target.lib";
import type { PreviewDevice } from "../preview/site-preview.client";

/** What is outlined in the preview. `show`: also scroll to it (`far`: only when none of it is in view). */
export type Outline = { key: string; selectors: string[]; name: string; show: "always" | "far" };

/** The page still grows this long (ms) after a section is shown: code and photos arrive, so the preview goes to it again. */
const SETTLES = 3000;

/** Space left above a section when the preview goes to it, so a sticky header doesn't cover its top. */
const TOP_SPACE = 72;

/**
 * Draws the outline over the page in the frame. A box of its own, because a
 * section's own outline goes under its raised parts, and moved with the page
 * (scroll, size, photos that load) without drawing the page again.
 */
function drawOutline(doc: Document, outline: Outline): () => void {
  const target = outline.selectors.map((selector) => doc.querySelector<HTMLElement>(selector)).find(Boolean);
  const view = doc.defaultView;
  if (!target || !view) return () => {};
  const box = doc.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:fixed;z-index:2147483646;pointer-events:none;box-sizing:border-box;border:3px solid #fdad28;border-radius:4px";
  const name = doc.createElement("span");
  name.textContent = outline.name;
  name.dir = "auto";
  name.style.cssText =
    "position:absolute;inset-block-start:0;inset-inline-start:0;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:3px 10px 4px;border-end-end-radius:8px;background:#fdad28;color:#0d3743;font:700 13px/1.5 system-ui,sans-serif";
  box.append(name);
  doc.documentElement.append(box);

  let frame = 0;
  const place = () => {
    frame = 0;
    const rect = target.getBoundingClientRect();
    box.style.display = rect.width && rect.height ? "" : "none";
    Object.assign(box.style, { left: `${rect.left}px`, top: `${rect.top}px`, width: `${rect.width}px`, height: `${rect.height}px` });
    // A scroll bar on the left (Arabic) moves a fixed box, but not what is measured.
    const off = rect.left - box.getBoundingClientRect().left;
    if (off) box.style.left = `${rect.left + off}px`;
  };
  const later = () => {
    frame ||= view.requestAnimationFrame(place);
  };
  const calm = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const goTo = (smooth: boolean) => view.scrollTo({ top: Math.max(0, view.scrollY + target.getBoundingClientRect().top - TOP_SPACE), behavior: smooth && !calm ? "smooth" : "instant" });
  let follow = false;
  const letGo = () => {
    follow = false;
  };
  const settled = view.setTimeout(letGo, SETTLES);
  for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) view.addEventListener(type, letGo, { passive: true });
  let height = doc.body.scrollHeight;
  const sizes = new view.ResizeObserver(() => {
    if (follow && doc.body.scrollHeight !== height) goTo(false);
    height = doc.body.scrollHeight;
    later();
  });
  sizes.observe(doc.body);
  sizes.observe(target);
  view.addEventListener("scroll", later, { passive: true });
  view.addEventListener("resize", later);
  place();

  const rect = target.getBoundingClientRect();
  const inView = rect.bottom > TOP_SPACE && rect.top < view.innerHeight - 40;
  if (rect.height && (outline.show === "always" ? rect.top < 0 || rect.top > view.innerHeight * 0.4 || rect.bottom > view.innerHeight : !inView)) {
    goTo(true);
  }
  follow = outline.show === "always";
  return () => {
    view.cancelAnimationFrame(frame);
    view.clearTimeout(settled);
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) view.removeEventListener(type, letGo);
    view.removeEventListener("scroll", later);
    view.removeEventListener("resize", later);
    sizes.disconnect();
    box.remove();
  };
}

/** The chosen page as it is now (unsaved fields too), with the header and footer. Pressing a section picks it. */
export function PagePreview({
  draft,
  page,
  view,
  adapter,
  locale,
  onLocale,
  outline,
  onPick,
  bar,
}: {
  draft: SiteDraft;
  page: SiteDraftPage | null;
  view: IdePreviewStore;
  adapter: Pick<IdeAdapter, "previewCode" | "previewCard">;
  locale: SiteLocale;
  onLocale: (locale: SiteLocale) => void;
  outline: Outline | null;
  onPick: (sectionId: string) => void;
  bar?: ReactNode;
}) {
  const t = useTranslations("storeEditor.uiBlocks.preview");
  const [device, setDevice] = useState<PreviewDevice>(firstDevice);
  const [doc, setDoc] = useState<Document | null>(null);
  const target = useMemo(() => pageTarget(draft, page, view.heroBanners), [draft, page, view.heroBanners]);
  const source = { draft, target, view, adapter, locale };
  const drawn = useSiteDrawings(source);

  const pick = useRef(onPick);
  useEffect(() => {
    pick.current = onPick;
  });
  const onDocument = useCallback((frame: Document) => {
    const stop = runCodeActions(frame);
    const onClick = (event: Event) => {
      const id = (event.target as Element | null)?.closest?.("[data-section-id]")?.getAttribute("data-section-id");
      if (id) pick.current(id);
    };
    frame.addEventListener("click", onClick, true);
    setDoc(frame);
    return () => {
      stop();
      frame.removeEventListener("click", onClick, true);
      setDoc(null);
    };
  }, []);

  // Another page opens at its top.
  const pageId = page?.id;
  useEffect(() => {
    doc?.defaultView?.scrollTo({ top: 0, behavior: "auto" });
  }, [doc, pageId]);

  // Drawn again only for another row, another page or another size; the selectors are the same row's.
  const key = outline ? `${outline.key}|${outline.show}|${outline.name}|${device}|${pageId}` : "";
  const latest = useRef(outline);
  useEffect(() => {
    latest.current = outline;
  });
  useEffect(() => {
    if (!doc || !key) return;
    let remove = () => {};
    // After a section that was just added is on the page; a pointer only passing over the list moves nothing.
    const timer = setTimeout(
      () => {
        if (latest.current) remove = drawOutline(doc, latest.current);
      },
      latest.current?.show === "far" ? 220 : 60,
    );
    return () => {
      clearTimeout(timer);
      remove();
    };
  }, [doc, key]);

  return (
    <section aria-label={t("label")} className="flex h-full min-h-0 min-w-0 flex-col">
      <PreviewBar device={device} onDevice={setDevice} locales={view.locales} locale={locale} onLocale={onLocale}>
        <div className="ms-auto flex min-w-0 items-center gap-2 text-xs text-(--s-subtle)">
          {drawn.live.loading && <LoaderCircle className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />}
          {bar ?? <span className="truncate max-lg:hidden">{t("hint")}</span>}
        </div>
      </PreviewBar>
      <SiteCanvas {...source} device={device} site={drawn} onDocument={onDocument} />
    </section>
  );
}
