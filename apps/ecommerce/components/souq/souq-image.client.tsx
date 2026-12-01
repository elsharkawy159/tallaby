"use client";

import Image from "next/image";
import { useState } from "react";
import { ImageOffIcon } from "lucide-react";
import { cn } from "@workspace/ui/lib/utils";
import type { SouqImageSrc } from "@/lib/souq/souq-image.lib";

/**
 * Every Souq photo (audit C1/C2). It fills its parent, which must be `relative`
 * with a fixed size or aspect ratio, so nothing shifts while it loads. Allowed
 * hosts go through the optimizer at the size `sizes` asks for; other hosts load
 * as they are. A missing or failed photo shows the grey placeholder, never white.
 * `eager` is for the page's LCP photo (the first card row, the main gallery photo).
 */
export function SouqImage({
  image,
  alt,
  sizes,
  eager = false,
  className,
  placeholderClassName,
}: {
  image: SouqImageSrc | null;
  alt: string;
  sizes: string;
  eager?: boolean;
  className?: string;
  placeholderClassName?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!image || failedSrc === image.src) return <SouqImagePlaceholder className={placeholderClassName} />;
  return (
    <Image
      src={image.src}
      alt={alt}
      fill
      sizes={sizes}
      unoptimized={!image.optimized}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      onError={() => setFailedSrc(image.src)}
      className={className}
    />
  );
}

/** The visible stand-in for a product with no usable photo. */
export function SouqImagePlaceholder({ className }: { className?: string }) {
  return (
    <span
      data-souq-placeholder=""
      aria-hidden
      className={cn("absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground/70", className)}
    >
      <ImageOffIcon className="size-1/4 max-h-10 max-w-10 min-h-4 min-w-4" strokeWidth={1.5} />
    </span>
  );
}
