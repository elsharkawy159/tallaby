import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { ForwardArrow } from "@/components/marketing/site/direction-icons";
import { TemplatePreviewCard } from "@/components/marketing/templates/template-preview-card";
import { themeDemoSrc } from "@workspace/lib/store-sites/theme-demo";
import { ThemeStars } from "./theme-stars";
import type { ThemeListItem } from "@/lib/themes/themes.types";
import { themesPath } from "@/lib/themes/themes-urls.lib";

/** What a theme is made for: its trade, else its industry. */
export async function getThemeTag(): Promise<(theme: ThemeListItem) => string> {
  const t = await getTranslations("themes.industries");
  return (theme) => theme.niches[0]?.name ?? t(theme.category);
}

/** The list page's card, for the other pages. */
export async function ThemeCards({ themes, sizes, eager = 0 }: { themes: readonly ThemeListItem[]; sizes: string; eager?: number }) {
  const [locale, t, tag] = await Promise.all([getLocale(), getTranslations("themes.list"), getThemeTag()]);
  return themes.map((theme, index) => (
    <TemplatePreviewCard
      key={theme.id}
      href={`/themes/${theme.id}`}
      name={theme.name}
      tag={tag(theme)}
      linkLabel={[t("viewNamed", { name: theme.name }), theme.rating && t("rating", theme.rating)].filter(Boolean).join(". ")}
      badge={t("free")}
      rating={theme.rating ? <ThemeStars rating={theme.rating} label={t("rating", theme.rating)} /> : null}
      shot={theme.shot}
      liveSrc={themeDemoSrc({ locale, key: theme.id, thumb: true, edition: theme.edition })}
      sizes={sizes}
      eager={index < eager}
    />
  ));
}

/** The top of a theme's desktop screenshot, still, filling its frame; the light 600 px file when it is enough. */
export function ThemeStill({ theme, sizes, className, eager }: { theme: Pick<ThemeListItem, "shot">; sizes: string; className?: string; eager?: boolean }) {
  const { shot } = theme;
  return (
    <span aria-hidden className={cn("relative block overflow-hidden bg-tint", className)}>
      {shot ? (
        // eslint-disable-next-line @next/next/no-img-element -- stored WebP shots with their own srcset, served as is
        <img
          src={shot.src}
          srcSet={shot.large ? `${shot.src} ${shot.width}w, ${shot.large.src} ${shot.large.width}w` : undefined}
          sizes={sizes}
          width={shot.width}
          height={shot.height}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          className="absolute inset-x-0 top-0 block h-auto w-full max-w-none select-none"
        />
      ) : null}
    </span>
  );
}

/**
 * A row that scrolls sideways to the screen's edges; the caller's classes make
 * it a grid on wider screens (`mx-0 px-0` there, in px breakpoints, so they win).
 */
export const RAIL =
  "no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pt-1 pb-2 min-[640px]:-mx-6 min-[640px]:scroll-px-6 min-[640px]:px-6 [&>*]:flex-none [&>*]:snap-start";

/** Six or so large cards: three across, two on tablets, a row to swipe on phones. */
export function ThemeCardRow({ themes }: { themes: readonly ThemeListItem[] }) {
  return (
    <div
      className={`${RAIL} max-[640px]:[&>*]:w-[76vw] min-[641px]:mx-0 min-[641px]:grid min-[641px]:grid-cols-2 min-[641px]:gap-x-6 min-[641px]:gap-y-12 min-[641px]:overflow-visible min-[641px]:px-0 min-[1081px]:grid-cols-3 min-[1081px]:gap-x-8`}
    >
      <ThemeCards themes={themes} sizes="(min-width: 1081px) 420px, (min-width: 641px) 46vw, 76vw" />
    </div>
  );
}

/** A section's title with the way to all of it. */
export async function ThemeSectionHeading({ title, href, label }: { title: string; href?: string; label?: string }) {
  const locale = await getLocale();
  return (
    <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 md:mb-9">
      <h2 className="text-[clamp(24px,3vw,34px)] leading-[1.35] font-bold text-balance text-ink-900 en:leading-[1.2] en:tracking-[-0.015em]">{title}</h2>
      {href && label ? (
        <Link href={themesPath(locale, href)} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-ink-brand underline-offset-4 hover:underline">
          {label}
          <ForwardArrow />
        </Link>
      ) : null}
    </div>
  );
}
