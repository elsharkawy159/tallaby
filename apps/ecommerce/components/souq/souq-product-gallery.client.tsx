"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { SOUQ_IMAGE_SIZES, type SouqImageSrc } from "@/lib/souq/souq-image.lib";
import { SouqImage } from "./souq-image.client";

/**
 * The product photos on a light square stage, with thumbnails to switch.
 * The first photo is the page's LCP: eager, high priority. No photo shows the placeholder.
 */
export function SouqProductGallery({ images, name }: { images: SouqImageSrc[]; name: string }) {
  const t = useTranslations("souq.product");
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0] ?? null;

  return (
    <section aria-label={t("gallery", { name })} className="space-y-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl border bg-muted/40">
        <SouqImage
          key={current?.src ?? "none"}
          image={current}
          alt={name}
          sizes={SOUQ_IMAGE_SIZES.gallery}
          eager={active === 0}
          className="object-contain p-3"
        />
      </div>
      {images.length > 1 ? (
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden">
          {images.map((image, i) => (
            <li key={image.src} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={t("photo", { n: i + 1 })}
                aria-current={i === active ? "true" : undefined}
                className={cn(
                  "relative block size-16 overflow-hidden rounded-lg border bg-muted/40 transition",
                  i === active ? "border-primary ring-1 ring-primary" : "hover:border-foreground/30",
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
