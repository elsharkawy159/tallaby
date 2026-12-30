"use client";

import * as React from "react";
import { Loader2, Maximize2, Minimize2, Monitor, Smartphone, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { TEMPLATE_PREVIEW_MOBILE_MEDIA, type PreviewShot } from "@workspace/store-sections/template-preview";
import { cn } from "@workspace/ui/lib/utils";
import { CtaButton } from "@/components/marketing/site/cta-button";

type Device = "desktop" | "mobile";

/** The screen each device draws the theme at; the frame is then scaled to the space it has. */
const DESIGN_WIDTH: Record<Device, number> = { desktop: 1280, mobile: 390 };

const ICON_BUTTON =
  "grid size-11 flex-none place-items-center rounded-full text-white/80 transition-colors outline-none hover:bg-white/10 hover:text-white focus-visible:ring-[3px] focus-visible:ring-white/80 [&_svg]:size-[18px]";

/** Keeps the page behind the maximized demo still and out of the keyboard's reach. */
function useCoverPage(ref: React.RefObject<HTMLElement | null>, active: boolean) {
  React.useEffect(() => {
    if (!active || !ref.current) return;
    const behind: Element[] = [];
    for (let node: Element = ref.current; node !== document.body && node.parentElement; node = node.parentElement) {
      behind.push(...[...node.parentElement.children].filter((other) => other !== node && !other.hasAttribute("inert")));
    }
    for (const element of behind) element.setAttribute("inert", "");
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => {
      for (const element of behind) element.removeAttribute("inert");
      document.documentElement.style.overflow = overflow;
    };
  }, [ref, active]);
}

/**
 * The top of a theme's page (ROADMAP.md F-122j): the theme on a stage of its
 * own colour, first as a picture, then live in the same frame, which can fill
 * the window. The demo has no address to open or link to (`themeDemoSrc`).
 * Maximizing only restyles the stage, so the demo keeps its page and scroll.
 * On phones it always opens over the whole screen. `children` is the rest of
 * the page; the bar with the price and the buttons stays under it.
 */
export function ThemeDemo({
  name,
  price,
  rating,
  src,
  useHref,
  shot,
  stage,
  children,
}: {
  name: string;
  price: string;
  /** The theme's stars, next to the price; null before it has an average. */
  rating: React.ReactNode;
  src: string;
  useHref: string;
  shot: PreviewShot | null;
  /** The stage's colour. */
  stage: string;
  children: React.ReactNode;
}) {
  const t = useTranslations("themes.demo");
  const [device, setDevice] = React.useState<Device | null>(null);
  const [live, setLive] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  /** The stage's height in the page while it is maximized; null: not maximized. */
  const [held, setHeld] = React.useState<number | null>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const holder = React.useRef<HTMLDivElement>(null);
  const stageBox = React.useRef<HTMLDivElement>(null);
  const screen = React.useRef<HTMLDivElement>(null);
  const toggle = React.useRef<HTMLButtonElement>(null);
  const close = React.useRef<HTMLButtonElement>(null);
  const view = React.useRef<HTMLButtonElement>(null);
  const full = held !== null;
  useCoverPage(stageBox, full);

  React.useEffect(() => {
    if (!live || !screen.current) return;
    const observer = new ResizeObserver(([entry]) => entry && setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(screen.current);
    return () => observer.disconnect();
  }, [live]);

  const minimize = React.useCallback(() => setHeld(null), []);
  const stop = React.useCallback(() => {
    setLive(false);
    setLoaded(false);
    setHeld(null);
    setDevice(null);
    // The pressed button is gone: back to the one that opened the demo.
    requestAnimationFrame(() => view.current?.focus({ preventScroll: true }));
  }, []);

  const start = (maximize: boolean) => {
    const phone = window.matchMedia(TEMPLATE_PREVIEW_MOBILE_MEDIA).matches;
    if (!device) setDevice(phone ? "mobile" : "desktop");
    setLive(true);
    if (maximize || phone) setHeld(holder.current?.offsetHeight ?? 0);
    else holder.current?.scrollIntoView({ block: "start" });
    requestAnimationFrame(() => (phone ? close : toggle).current?.focus({ preventScroll: true }));
  };

  React.useEffect(() => {
    if (!full) return;
    const phone = window.matchMedia(TEMPLATE_PREVIEW_MOBILE_MEDIA).matches;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && (phone ? stop() : minimize());
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full, minimize, stop]);

  const shown = device ?? "desktop";
  const drawn = full ? (shown === "mobile" ? size.width : Math.max(size.width, DESIGN_WIDTH.desktop)) : DESIGN_WIDTH[shown];
  const scale = drawn ? size.width / drawn : 0;
  const phoneShot = shot?.mobile;

  return (
    <>
      <div ref={holder} className="scroll-mt-16" style={full ? { height: held } : undefined}>
        <div
          ref={stageBox}
          {...(full ? { role: "dialog", "aria-modal": true, "aria-label": t("frame", { name }) } : {})}
          style={{ background: stage }}
          className={cn("flex flex-col text-white", full ? "fixed inset-0 z-[100]" : "px-4 pt-6 pb-9 min-[641px]:pt-2 min-[641px]:pb-12")}
        >
          <div className={cn("grid-cols-[1fr_auto_1fr] items-center gap-3", full ? "grid h-15 flex-none px-2 min-[641px]:px-4" : "mx-auto hidden h-15 w-full max-w-[1160px] min-[641px]:grid")}>
            <div className="flex min-w-0 items-center gap-1">
              {live ? (
                <button ref={close} type="button" onClick={stop} aria-label={t("close")} title={t("close")} className={ICON_BUTTON}>
                  <X aria-hidden />
                </button>
              ) : null}
              {full ? <span className="truncate text-[15px] font-bold max-[640px]:hidden">{name}</span> : null}
            </div>
            <div role="group" aria-label={t("device")} className="flex rounded-full bg-white/10 p-1">
              {(["desktop", "mobile"] as const).map((option) => {
                const Icon = option === "desktop" ? Monitor : Smartphone;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-label={t(option)}
                    title={t(option)}
                    aria-pressed={shown === option}
                    onClick={() => setDevice(option)}
                    className={cn(
                      "grid h-9 w-12 place-items-center rounded-full transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-white/80",
                      shown === option ? "bg-white text-black" : "text-white/75 hover:text-white",
                    )}
                  >
                    <Icon aria-hidden className="size-[18px]" />
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-end gap-2">
              {full ? (
                <CtaButton asChild size="sm" className="max-[640px]:px-3.5">
                  <a href={useHref}>
                    <span className="max-[640px]:hidden">{t("use")}</span>
                    <span className="min-[641px]:hidden">{t("useShort")}</span>
                  </a>
                </CtaButton>
              ) : null}
              <button
                ref={toggle}
                type="button"
                onClick={() => (full ? minimize() : start(true))}
                aria-label={t(full ? "minimize" : "maximize")}
                title={t(full ? "minimize" : "maximize")}
                className={cn(ICON_BUTTON, "max-[640px]:hidden")}
              >
                {full ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
              </button>
            </div>
          </div>

          <div className={cn("flex min-h-0 justify-center", full && "flex-1")}>
            <div
              ref={screen}
              className={cn(
                "relative overflow-hidden bg-white",
                full && (shown === "mobile" ? "h-full w-full max-w-[430px]" : "size-full"),
                !full && shown === "mobile" && "box-content aspect-[9/19] h-[min(72svh,760px)] rounded-[34px] border-[9px] border-black",
                !full && shown === "desktop" && "aspect-[16/10] w-[min(100%,1160px,115svh)] rounded-xl",
                // Before a choice, phones show the theme on a phone.
                !full && !device && "max-[640px]:aspect-[3/4] max-[640px]:w-[min(68vw,300px)] max-[640px]:rounded-[26px]",
              )}
            >
              {shot && !loaded ? (
                <picture>
                  {phoneShot && shown === "mobile" ? <source srcSet={phoneShot.src} width={phoneShot.width} height={phoneShot.height} /> : null}
                  {phoneShot && !device ? <source media={TEMPLATE_PREVIEW_MOBILE_MEDIA} srcSet={phoneShot.src} width={phoneShot.width} height={phoneShot.height} /> : null}
                  <img
                    src={shot.src}
                    srcSet={shot.large ? `${shot.src} ${shot.width}w, ${shot.large.src} ${shot.large.width}w` : undefined}
                    sizes="(min-width: 1240px) 1160px, 94vw"
                    width={shot.width}
                    height={shot.height}
                    alt=""
                    fetchPriority="high"
                    draggable={false}
                    className="absolute inset-x-0 top-0 block h-auto w-full max-w-none select-none"
                  />
                </picture>
              ) : null}
              {live ? (
                <>
                  <iframe
                    src={src}
                    title={t("frame", { name })}
                    onLoad={() => setLoaded(true)}
                    // Left in both directions: the scale starts from that corner.
                    className={cn("absolute top-0 left-0 max-w-none origin-top-left border-0 bg-white", !loaded && "opacity-0")}
                    style={{ width: drawn, height: scale ? size.height / scale : 0, transform: `scale(${scale})` }}
                  />
                  {loaded ? null : (
                    <span role="status" className="absolute inset-0 grid place-items-center bg-black/35">
                      <Loader2 aria-hidden className="size-7 animate-spin text-white" />
                      <span className="sr-only">{t("loading")}</span>
                    </span>
                  )}
                </>
              ) : (
                // The picture opens the demo too; the labelled button is in the bar below.
                <button type="button" tabIndex={-1} aria-hidden onClick={() => start(false)} className="absolute inset-0 cursor-pointer" />
              )}
            </div>
          </div>
        </div>
      </div>

      {children}

      <div
        role="group"
        aria-label={t("actions")}
        data-print="hide"
        className="pointer-events-none sticky bottom-0 z-40 flex justify-center min-[641px]:bottom-5 min-[641px]:px-5"
      >
        <div className="pointer-events-auto flex w-full items-center gap-2.5 border-t border-line bg-surface px-4 pt-2.5 pb-[calc(10px+env(safe-area-inset-bottom))] min-[641px]:w-auto min-[641px]:gap-3 min-[641px]:rounded-full min-[641px]:border min-[641px]:py-2.5 min-[641px]:ps-7 min-[641px]:pe-2.5 min-[641px]:shadow-raise">
          <p className="me-auto min-w-0 leading-[1.4] min-[641px]:me-5">
            <strong className="block truncate text-[15px] font-bold text-ink-900">{name}</strong>
            <span className="flex items-center gap-2 text-[13px] text-ink-600">
              {price}
              {rating}
            </span>
          </p>
          {live ? null : (
            <CtaButton ref={view} type="button" tone="outline" size="sm" className="max-[640px]:px-3.5" onClick={() => start(false)}>
              {t("view")}
            </CtaButton>
          )}
          <CtaButton asChild size="sm" className="max-[640px]:px-3.5">
            <a href={useHref}>{t("use")}</a>
          </CtaButton>
        </div>
      </div>
    </>
  );
}
