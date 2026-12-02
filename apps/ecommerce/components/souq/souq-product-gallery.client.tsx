"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { SOUQ_IMAGE_SIZES, type SouqImageSrc } from "@/lib/souq/souq-image.lib";
import { SouqImage } from "./souq-image.client";
import { useSouqSelectedOption } from "./souq-product-buy.client";

/**
 * The product photos on a light square stage, with thumbnails to switch
 * (a row on phones, a column at the start side from `lg`). A chosen variant
 * with photos of its own shows those instead, as the store's page does, and
 * the gallery starts again at its first photo. The first photo is the page's
 * LCP: eager, high priority. No photo shows the placeholder.
 */
export function SouqProductGallery({ images, name }: { images: SouqImageSrc[]; name: string }) {
  const option = useSouqSelectedOption();
  const shown = option && option.images.length > 0 ? option.images : images;
  // A new set of photos starts at its first one.
  const setKey = shown.map((image) => image.src).join("|");
  return <GalleryView key={setKey} images={shown} name={name} />;
}

function GalleryView({ images, name }: { images: SouqImageSrc[]; name: string }) {
  const t = useTranslations("souq.product");
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0] ?? null;

  return (
    <section
      aria-label={t("gallery", { name })}
      className="min-w-0 space-y-3 lg:grid lg:grid-cols-[64px_minmax(0,1fr)] lg:gap-3 lg:space-y-0"
    >
      <div className="relative aspect-square overflow-hidden rounded-xl bg-(--souq-stage) lg:col-start-2 lg:row-start-1">
        <SouqImage
          key={current?.src ?? "none"}
          image={current}
          alt={name}
          sizes={SOUQ_IMAGE_SIZES.gallery}
          eager={active === 0}
          className="object-contain p-4"
        />
      </div>
      {images.length > 1 ? (
        <ul
          data-souq-thumbs
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 lg:col-start-1 lg:row-start-1 lg:max-h-[520px] lg:flex-col lg:overflow-y-auto lg:overflow-x-visible lg:pb-0 [&::-webkit-scrollbar]:hidden"
        >
          {images.map((image, i) => (
            <li key={image.src} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(i)}
                onMouseEnter={() => setActive(i)}
                aria-label={t("photo", { n: i + 1 })}
                aria-current={i === active ? "true" : undefined}
                className={cn(
                  "relative block size-16 overflow-hidden rounded-lg border bg-(--souq-stage) transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--souq-brand)",
                  i === active ? "border-(--souq-brand) ring-1 ring-(--souq-brand)" : "border-(--souq-line) hover:border-(--souq-muted)",
                )}
              >
                <SouqImage image={image} alt="" sizes={SOUQ_IMAGE_SIZES.galleryThumb} className="object-contain p-1" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
