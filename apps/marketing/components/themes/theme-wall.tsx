import type { CSSProperties } from "react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { MarqueeFrame } from "@/components/marketing/site/marquee-frame.client";
import type { ThemeListItem } from "@/lib/themes/themes.types";
import { themesPath } from "@/lib/themes/themes-urls.lib";
import { ThemeStill } from "./theme-cards";

/** Seconds each card takes to pass: slow enough to look at one. */
const SECONDS_PER_CARD = 7;

/** One theme: the top of its page, and on every other card the same page on a phone in front. */
function WallCard({ theme, href, label, phone, copy, eager }: { theme: ThemeListItem; href: string; label: string; phone: boolean; copy: boolean; eager: boolean }) {
  const mobile = phone ? theme.shot?.mobile : null;
  return (
    <li className="w-[72vw] max-w-[270px] flex-none md:w-[400px] md:max-w-none">
      <Link
        href={href}
        prefetch={false}
        aria-label={label}
        tabIndex={copy ? -1 : undefined}
        className="relative block overflow-hidden rounded-[16px] outline-none focus-visible:ring-[3px] focus-visible:ring-teal-500 focus-visible:ring-inset"
      >
        <ThemeStill theme={theme} eager={eager} sizes="(min-width: 768px) 400px, 270px" className="aspect-[8/5] rounded-[16px] border border-line" />
        {mobile ? (
          <span aria-hidden className="absolute end-[7%] bottom-0 block w-[21%] translate-y-[14%] overflow-hidden rounded-[14px] border-[3px] border-black bg-white shadow-raise">
            {/* eslint-disable-next-line @next/next/no-img-element -- a stored WebP shot, served as is */}
            <img src={mobile.src} width={mobile.width} height={mobile.height} alt="" loading="lazy" decoding="async" draggable={false} className="block h-auto w-full select-none" />
          </span>
        ) : null}
      </Link>
    </li>
  );
}

/**
 * Two rows of themes gliding in opposite directions (owner, 2026-12-30). They
 * stop under the pointer, on keyboard focus and with the button; with reduced
 * motion they are two still rows to swipe. Each row is drawn twice to loop.
 */
export async function ThemeWall({ rows }: { rows: readonly (readonly ThemeListItem[])[] }) {
  const [locale, t, tList] = await Promise.all([getLocale(), getTranslations("themes.home"), getTranslations("themes.list")]);
  return (
    <MarqueeFrame pause={t("wallPause")} play={t("wallPlay")}>
      {rows.map((themes, row) => (
        <div
          key={row}
          data-reverse={row % 2 ? "" : undefined}
          style={{ "--marquee-duration": `${themes.length * SECONDS_PER_CARD}s` } as CSSProperties}
          className="store-marquee-track flex w-max"
        >
          {[false, true].map((copy) => (
            <ul key={String(copy)} aria-hidden={copy || undefined} data-marquee-copy={copy ? "" : undefined} className="flex flex-none gap-4 pe-4 md:gap-6 md:pe-6">
              {themes.map((theme, index) => (
                <WallCard
                  key={theme.id}
                  theme={theme}
                  href={themesPath(locale, `/themes/${theme.id}`)}
                  label={tList("viewNamed", { name: theme.name })}
                  phone={index % 2 === row % 2}
                  copy={copy}
                  eager={!copy && index < 4}
                />
              ))}
            </ul>
          ))}
        </div>
      ))}
    </MarqueeFrame>
  );
}
