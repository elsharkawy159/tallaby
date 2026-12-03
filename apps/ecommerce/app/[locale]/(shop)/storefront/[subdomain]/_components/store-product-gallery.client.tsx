"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@workspace/ui/components/carousel";
import { getPublicUrl } from "@workspace/ui/lib/utils";
import { ShareProductPopover } from "@/components/product";
import { ImageWithFallback } from "@/components/shared/image-with-fallback";
import { useAffiliateShareCoupon } from "@/hooks/use-affiliate-share-coupon";
import { PRODUCT_IMAGE_FALLBACK, cn } from "@/lib/utils";
import { StoreWishlistButton } from "./store-wishlist-button.client";

/**
 * The store product page's gallery (the store look of `ProductImages`): a
 * square white stage (the store's product stage colour when it has one) that swipes on every screen, the
 * discount badge at the top start, round wishlist and share buttons at the
 * top end, dots on phones (the active one a pill), and 72px thumbnails below
 * on phones and beside (or below, or none) on desktop. Hover zoom on desktop.
 * The product's videos (0203) follow the photos, with the browser's own
 * player; leaving a video's slide pauses it.
 */

type Slide = { path: string | null; video: boolean };

/** A swipe that starts on a player's controls seeks the video instead of moving the carousel. */
const startsOnVideoControls = (event: Event) => {
  if (!(event.target instanceof HTMLVideoElement)) return false;
  const y = "touches" in event ? (event as TouchEvent).touches[0]?.clientY : (event as unknown as { clientY?: number }).clientY;
  const rect = event.target.getBoundingClientRect();
  return y !== undefined && y > rect.bottom - 64;
};

const TOOL =
  "size-11 rounded-full border-0 bg-(--sf-paper) text-(--sf-ink) shadow-[0_4px_14px_rgba(0,0,0,0.12)] ring-0 hover:bg-(--sf-paper) hover:text-(--sf-brand) md:size-11";

export function StoreGallery({
  productId,
  images,
  videos,
  productName,
  description,
  bulletPoints,
  discountPercent,
  thumbs,
  zoom,
}: {
  productId: string;
  images: string[];
  videos: string[];
  productName: string;
  description?: string | null;
  bulletPoints?: string[];
  discountPercent: number | null;
  thumbs: "side" | "bottom" | "none";
  zoom: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("storeProduct");
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null);
  const { coupon, isReady } = useAffiliateShareCoupon();
  const photos: Slide[] = images.length ? images.map((path) => ({ path, video: false })) : [{ path: null, video: false }];
  const slides: Slide[] = [...photos, ...videos.map((path) => ({ path, video: true }))];
  const many = slides.length > 1;
  const stageRef = useRef<HTMLDivElement>(null);
  const slideLabel = (slide: Slide, index: number) => t(slide.video ? "videoOf" : "photoOf", { index: index + 1, total: slides.length });

  useEffect(() => {
    if (!api) return;
    const onSelect = () => {
      setCurrent(api.selectedScrollSnap());
      stageRef.current?.querySelectorAll("video").forEach((video) => video.pause());
    };
    onSelect();
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  const src = (image: string | null) => (image ? getPublicUrl(image, "products") || PRODUCT_IMAGE_FALLBACK : PRODUCT_IMAGE_FALLBACK);
  const currentSlide = slides[Math.min(current, slides.length - 1)];
  // Sharing needs a photo, so a video shares the first one.
  const active = (currentSlide?.video ? images[0] : currentSlide?.path) ?? null;

  // Desktop pointers only: a tap on a phone must not zoom.
  const onMove = (event: MouseEvent<HTMLDivElement>) => {
    if (!zoom || !window.matchMedia("(hover: hover) and (min-width: 1024px)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setLens({ x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 });
  };

  const thumbList = many && thumbs !== "none" && (
    <div
      className={cn(
        "flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none]",
        thumbs === "side" && "lg:order-first lg:max-h-[600px] lg:flex-col lg:overflow-y-auto lg:overflow-x-visible lg:pb-0",
      )}
    >
      {slides.map((slide, index) => (
        <button
          key={`${slide.path}-${index}`}
          type="button"
          onClick={() => api?.scrollTo(index)}
          aria-label={slideLabel(slide, index)}
          aria-current={index === current}
          className={cn(
            "relative size-[72px] shrink-0 overflow-hidden rounded-xl border border-(--sf-line) bg-(--sf-stage-bg,#ffffff) outline-2 -outline-offset-2 transition-[outline-color] motion-reduce:transition-none",
            index === current ? "outline-(--sf-brand)" : "outline-transparent hover:outline-(--sf-line)",
          )}
        >
          {slide.video ? (
            <>
              {/* #t=0.1: Safari shows no first frame without a start time. */}
              <video src={`${src(slide.path)}#t=0.1`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden className="pointer-events-none size-full object-cover" />
              <span aria-hidden className="absolute inset-0 grid place-items-center">
                <span className="grid size-7 place-items-center rounded-full bg-black/55 text-white">
                  <Play className="size-3.5 fill-current" />
                </span>
              </span>
            </>
          ) : (
            <ImageWithFallback src={src(slide.path)} alt="" fill sizes="72px" className="object-contain p-1.5" />
          )}
        </button>
      ))}
    </div>
  );

  return (
    <div className={cn("grid min-w-0 gap-3", thumbs === "side" && many && "lg:grid-cols-[72px_minmax(0,1fr)] lg:items-start lg:gap-4")}>
      <div className="relative min-w-0">
        <div ref={stageRef} className="overflow-hidden rounded-[calc(var(--sf-radius,12px)*1.5)] bg-(--sf-stage-bg,#ffffff)">
          <Carousel
            setApi={setApi}
            className="w-full"
            aria-label={t("photos")}
            opts={{ align: "start", loop: many, direction: locale === "ar" ? "rtl" : "ltr", watchDrag: (_, event) => !startsOnVideoControls(event) }}
          >
            <CarouselContent className="ms-0">
              {slides.map((slide, index) => (
                <CarouselItem key={`${slide.path}-${index}`} className="ps-0" aria-label={slideLabel(slide, index)}>
                  {slide.video ? (
                    <div className="relative aspect-square overflow-hidden bg-black">
                      <video src={`${src(slide.path)}#t=0.1`} controls playsInline preload="metadata" className="size-full object-contain" />
                    </div>
                  ) : (
                  <div
                    className={cn("relative aspect-square overflow-hidden", zoom && "lg:cursor-zoom-in")}
                    onMouseMove={onMove}
                    onMouseLeave={() => setLens(null)}
                  >
                    <ImageWithFallback
                      src={src(slide.path)}
                      alt={index === 0 ? productName : `${productName} ${index + 1}`}
                      fill
                      sizes="(max-width: 1024px) 100vw, 50vw"
                      priority={index === 0}
                      fetchPriority={index === 0 ? "high" : "low"}
                      className="object-contain transition-transform duration-200 ease-out motion-reduce:transition-none bg-(--sf-stage-bg,#ffffff)"
                      style={
                        lens && index === current
                          ? { transform: "scale(1.8)", transformOrigin: `${lens.x}% ${lens.y}%` }
                          : undefined
                      }
                    />
                  </div>
                  )}
                </CarouselItem>
              ))}
            </CarouselContent>
          </Carousel>
        </div>

        {/* Badges at the top start, tools at the top end. Only the badge text is
            LTR: `dir` on the badge itself would flip `start` to the left on
            Arabic pages, under the wishlist button. */}
        {discountPercent != null && (
          <span
            className="pointer-events-none absolute start-3 top-3 z-10 rounded-full px-2.5 py-1 text-xs font-extrabold leading-none text-white md:start-4 md:top-4 md:text-[13px]"
            style={{ background: "var(--destructive,#dc2626)" }}
          >
            <bdi dir="ltr">{t("discountBadge", { percent: discountPercent })}</bdi>
          </span>
        )}

        <div className="absolute end-3 top-3 z-10 flex flex-col gap-2 md:end-4 md:top-4">
          <StoreWishlistButton productId={productId} className={cn("inline-flex items-center justify-center", TOOL)} />
          <ShareProductPopover
            title={productName}
            image={active ? getPublicUrl(active, "products") : undefined}
            description={description}
            bulletPoints={bulletPoints}
            coupon={coupon}
            isUrlReady={isReady}
            className={TOOL}
          />
        </div>

        {/* Phones: where you are in the photos. */}
        {many && (
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5 lg:hidden">
            {slides.map((slide, index) => (
              <span
                key={`${slide.path}-${index}`}
                className={cn(
                  "h-1.5 rounded-full transition-[width] duration-200 motion-reduce:transition-none",
                  index === current ? "w-5 bg-(--sf-ink)" : "w-1.5 bg-[color-mix(in_srgb,var(--sf-ink)_25%,transparent)]",
                )}
              />
            ))}
          </div>
        )}
      </div>

      {thumbList}
    </div>
  );
}
