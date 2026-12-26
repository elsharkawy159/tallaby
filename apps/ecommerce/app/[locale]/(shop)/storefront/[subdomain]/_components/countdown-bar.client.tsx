"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { countdownParts } from "@workspace/lib/orders/coupon-popup";
import { countdownBarInk } from "@workspace/lib/stores/countdown-bar";
import { Link } from "@/i18n/navigation";
import { pad2 } from "@/components/storefront/store-offer.lib";

const UNITS = ["days", "hours", "minutes", "seconds"] as const;

/**
 * Apps › Countdown bar (F-124k): the seller's message and the time left until
 * a real date, above the store's header. It scrolls away with the page (the
 * header under it may stay). Time is read after mount, so the server and the
 * first client render match; "--" keeps the bar's height until then, and it
 * leaves once the date passes.
 */
export function CountdownBar({ text, endsAt, link, color }: { text: string; endsAt: string; link: string; color: string | null }) {
  const t = useTranslations("storeOffer");
  const deadline = Date.parse(endsAt);
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);

  if (now !== null && now >= deadline) return null;
  const parts = now === null ? null : countdownParts(deadline - now);

  const content = (
    <>
      <span className="min-w-0 text-sm leading-snug font-bold text-balance break-words">{text}</span>
      {/* One reading for screen readers, not a new one every second. */}
      {parts && <span className="sr-only">{t("endsInLabel", { days: parts.days, hours: parts.hours, minutes: parts.minutes })}</span>}
      <span aria-hidden className="flex shrink-0 items-start gap-3">
        {UNITS.map((unit) => (
          <span key={unit} className="grid min-w-8 text-center">
            <span className="text-base leading-tight font-extrabold tabular-nums">{parts ? pad2(parts[unit]) : "--"}</span>
            <span className="text-[11px] leading-tight opacity-85">{t(`units.${unit}`)}</span>
          </span>
        ))}
      </span>
    </>
  );
  const row = "mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-1.5 px-4 py-2 text-center";

  return (
    <div
      data-countdown-bar=""
      style={color ? { background: color, color: countdownBarInk(color) } : { background: "var(--sf-brand)", color: "var(--sf-brand-ink, #fff)" }}
    >
      {link ? (
        <Link href={link} className={`${row} text-inherit no-underline outline-none focus-visible:underline`}>
          {content}
        </Link>
      ) : (
        <div className={row}>{content}</div>
      )}
    </div>
  );
}
