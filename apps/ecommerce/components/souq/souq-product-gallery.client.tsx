"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";

/** The product photos on a light square stage, with thumbnails to switch. */
export function SouqProductGallery({ images, name }: { images: string[]; name: string }) {
  const t = useTranslations("souq.product");
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];

  return (
    <section aria-label={t("gallery", { name })} className="space-y-3">
      <div className="aspect-square overflow-hidden rounded-2xl border bg-muted/40">
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element -- seller photos come from many hosts; the stage keeps them uniform
          <img src={current} alt={name} className="size-full object-contain p-3" />
        ) : null}
      </div>
      {images.length > 1 ? (
        <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden">
          {images.map((src, i) => (
            <li key={src} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={t("photo", { n: i + 1 })}
                aria-current={i === active ? "true" : undefined}
                className={cn(
                  "block size-16 overflow-hidden rounded-lg border bg-muted/40 transition",
                  i === active ? "border-primary ring-1 ring-primary" : "hover:border-foreground/30",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- seller photos come from many hosts */}
                <img src={src} alt="" loading="lazy" className="size-full object-contain p-1" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
