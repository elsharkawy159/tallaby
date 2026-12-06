"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LoaderCircle } from "lucide-react";
import type { DesignSystem, SectionInstance, SiteLocale } from "@workspace/store-sections";
import { SECTION_PRESETS, localized, walkNodes, type ChromePart, type SectionPreset, type StoreProfile } from "@workspace/store-sections/render";
import { chromeFromPreset, presetChromePart } from "@workspace/store-editor/lib/editor-library.lib";
import { cn } from "@/lib/utils";
import { SitePreview, type PreviewCatalog } from "../../_components/site-preview.client";

type Look = { store: StoreProfile; catalog: PreviewCatalog; designSystem: DesignSystem; locale: SiteLocale; fontClassName: string; translated: boolean };

const WIDTH = 1280;
const HEIGHT: Record<ChromePart, number> = { header: 190, footer: 560 };

/** A sign-up footer shows nothing until its form is made, so it isn't offered here. */
function needsForm(instance: SectionInstance): boolean {
  let found = false;
  walkNodes(instance.componentTree, (node) => {
    if (node.type === "storeForm") found = true;
  });
  return found;
}

/**
 * The ready-made headers or footers, each drawn with the store's own name,
 * logo and colours. Picking one keeps every setting of the page. Loaded only
 * when it opens (the section library is large).
 */
export default function DesignPicker({ part, current, look, storeName, defaultLocale, onPick }: { part: ChromePart; current: SectionInstance | null; look: Look; storeName: string; defaultLocale: SiteLocale; onPick: (instance: SectionInstance) => void }) {
  const t = useTranslations("headerFooter.designs");
  const locale = useLocale() === "en" ? "en" : "ar";
  const choices = useMemo(
    () =>
      SECTION_PRESETS.filter((preset) => presetChromePart(preset) === part).flatMap((preset: SectionPreset) => {
        const instance = chromeFromPreset(current, preset, crypto.randomUUID(), { defaultLocale, storeName });
        return instance && !needsForm(instance) ? [{ preset, instance }] : [];
      }),
    [part, current, defaultLocale, storeName],
  );
  return (
    <ul className={cn("grid gap-3", part === "footer" && "min-[720px]:grid-cols-2")}>
      {choices.map(({ preset, instance }) => {
        const name = localized(preset.name, locale);
        return (
          <li key={preset.id}>
            <button
              type="button"
              onClick={() => onPick(instance)}
              aria-label={t("use", { name })}
              className="block w-full cursor-pointer overflow-hidden rounded-2xl border-[1.5px] border-(--s-line) bg-(--s-surface) text-start transition-[border-color,box-shadow] duration-150 hover:border-(--s-primary) hover:shadow-(--s-shadow-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--s-primary)"
            >
              <Thumbnail part={part} instance={instance} look={look} />
              <span className="block border-t border-(--s-line-soft) px-3.5 py-2.5 text-[13px] font-bold text-(--s-ink)">{name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** One design at a computer's width, scaled down. Drawn once it scrolls into view. */
function Thumbnail({ part, instance, look }: { part: ChromePart; instance: SectionInstance; look: Look }) {
  const box = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const seen = new IntersectionObserver(([entry]) => entry?.isIntersecting && setVisible(true), { rootMargin: "150px" });
    const sized = new ResizeObserver(() => setScale(element.clientWidth / WIDTH));
    seen.observe(element);
    sized.observe(element);
    return () => {
      seen.disconnect();
      sized.disconnect();
    };
  }, []);
  return (
    <span ref={box} aria-hidden inert dir="ltr" className="relative block w-full overflow-hidden bg-white" style={{ aspectRatio: `${WIDTH} / ${HEIGHT[part]}` }}>
      {visible && scale > 0 ? (
        <span className="pointer-events-none absolute start-0 top-0 block origin-top-left [&_iframe]:rounded-none [&_iframe]:border-0" style={{ width: WIDTH, height: HEIGHT[part], transform: `scale(${scale})` }}>
          <SitePreview className="h-full" sections={[]} header={part === "header" ? instance : null} footer={part === "footer" ? instance : null} defaultLocale={look.locale} bottomNav={false} {...look} />
        </span>
      ) : (
        <LoaderCircle className="absolute inset-0 m-auto size-4 animate-spin text-neutral-400 motion-reduce:animate-none" />
      )}
    </span>
  );
}
