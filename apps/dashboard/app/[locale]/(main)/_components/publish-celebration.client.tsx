"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Copy, ExternalLink } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@workspace/ui/components/dialog";
import { requestWelcomeGiftCheck } from "@/components/layout/welcome-gift.lib";
import { Link } from "@/i18n/navigation";
import { prefersLightMotion } from "@/lib/utils/light-motion.lib";
import type { SetupStepKey } from "./setup-checklist.lib";

export type LiveSite = { url: string; hostname: string };

/**
 * "Your store is live!" over a confetti burst, after a store goes live (the
 * home checklist and Website › Overview, and `StoreLiveCelebration` when a
 * new store goes live by itself). Open while `live` is set; the
 * caller clears it in `onClose` (and refreshes then, so the dialog is not
 * unmounted by the refreshed page under it). Closing it lets the welcome
 * gift popup (0119) check, so a new seller sees it right after this one.
 */
export function PublishCelebration({
  live,
  onClose,
  nextStep = null,
}: {
  live: LiveSite | null;
  onClose: () => void;
  /** The next open setup step, shown under the link (F-145f); none when setup is done or unknown. */
  nextStep?: { key: SetupStepKey; href: string } | null;
}) {
  const t = useTranslations("home.setup.publish");
  const tSteps = useTranslations("home.setup.tasks");

  const copy = async () => {
    if (!live) return;
    try {
      await navigator.clipboard.writeText(live.url);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };

  return (
    <>
      {live && <Confetti />}
      <Dialog
        open={live !== null}
        onOpenChange={(open) => {
          if (open) return;
          onClose();
          requestWelcomeGiftCheck();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="items-center text-center sm:text-center">
            <Image
              src="/illustrations/onboarding/store-published.png"
              alt=""
              aria-hidden
              width={112}
              height={112}
              className="mb-1 size-28 select-none motion-safe:animate-bounce"
            />
            <DialogTitle className="text-xl">{t("successTitle")}</DialogTitle>
            <DialogDescription>{t("successBody")}</DialogDescription>
          </DialogHeader>
          {live && (
            <a
              href={live.url}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="block truncate rounded-xl border bg-muted/50 px-4 py-3 text-center font-mono text-base font-semibold text-primary hover:underline"
            >
              {live.hostname}
            </a>
          )}
          {nextStep && (
            <p className="text-center text-sm">
              <Link
                href={nextStep.href}
                className="font-semibold text-primary underline-offset-2 hover:underline"
                onClick={() => {
                  onClose();
                  requestWelcomeGiftCheck();
                }}
              >
                {t("nextStep", { step: tSteps(`${nextStep.key}.title`) })}
              </Link>
            </p>
          )}
          <DialogFooter className="gap-2 sm:justify-center">
            <Button type="button" variant="neutral" onClick={copy}>
              <Copy aria-hidden />
              {t("copy")}
            </Button>
            {live && (
              <Button asChild>
                <a href={live.url} target="_blank" rel="noopener noreferrer">
                  <ExternalLink aria-hidden />
                  {t("visit")}
                </a>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

const COLORS = ["#f59e0b", "#3b82f6", "#10b981", "#ef4444", "#8b5cf6", "#ec4899", "#facc15"];
const DURATION_MS = 3800;

/** A one-off confetti burst from both bottom corners, over the whole screen. Skipped for reduced motion. */
export function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Fewer pieces on a smaller canvas on phones and tablets.
    const light = prefersLightMotion();
    const dpr = light ? 1 : window.devicePixelRatio || 1;
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const w = window.innerWidth;
    const h = window.innerHeight;
    const pieces = Array.from({ length: light ? 60 : 180 }, (_, i) => {
      const left = i % 2 === 0;
      const angle = ((left ? -60 : -120) + (Math.random() - 0.5) * 50) * (Math.PI / 180);
      const speed = 9 + Math.random() * 11;
      return {
        x: left ? 0 : w,
        y: h,
        vx: Math.cos(angle) * speed * (w / 1200 + 0.6),
        vy: Math.sin(angle) * speed * (h / 900 + 0.5),
        size: 6 + Math.random() * 6,
        color: COLORS[i % COLORS.length]!,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.3,
        delay: Math.random() * 250,
      };
    });

    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = Math.max(0, Math.min(1, (DURATION_MS - elapsed) / 800));
      for (const p of pieces) {
        if (elapsed < p.delay) continue;
        p.vy += 0.28;
        p.vx *= 0.985;
        p.vy *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.spin;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      }
      if (elapsed < DURATION_MS) frame = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, w, h);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[60] size-full" />;
}
