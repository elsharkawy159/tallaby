import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Check } from "lucide-react";
import { previewParts } from "@workspace/store-sections/template-preview";
import { STYLE_COLLECTIONS, collectionPath } from "@/lib/themes/theme-collections";
import { everyThemeItems } from "@/lib/themes/theme-industries";
import type { ThemeEntry } from "@/lib/themes/themes.types";
import { themesPath } from "@/lib/themes/themes-urls.lib";
import { RAIL } from "./theme-cards";

/** What the theme looks like below its first screen and on a phone: three pictures, a row to swipe on phones. Never the whole page (F-122j). */
export async function ThemePictures({ theme }: { theme: ThemeEntry }) {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("themes.theme")]);
  const phone = theme.shot?.mobile;
  const frame = "overflow-hidden rounded-[16px] border border-line bg-tint";
  return (
    <section aria-label={t("pictures")} className="mt-8 md:mt-10">
      <ul className={`${RAIL} min-[641px]:mx-0 min-[641px]:grid min-[641px]:grid-cols-[1.6fr_1.6fr_0.72fr] min-[641px]:gap-5 min-[641px]:overflow-visible min-[641px]:px-0`}>
        {previewParts(theme.id, locale).map(({ src, width, height }) => (
          <li key={src} className="max-[640px]:w-[82vw]">
            {/* eslint-disable-next-line @next/next/no-img-element -- a stored WebP shot, served as is */}
            <img src={src} width={width} height={height} alt={t("partAlt", { name: theme.name })} loading="lazy" decoding="async" draggable={false} className={`${frame} block h-auto w-full`} />
          </li>
        ))}
        {phone ? (
          <li className={`${frame} relative max-[640px]:w-[36vw]`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a stored WebP shot, served as is */}
            <img src={phone.src} width={phone.width} height={phone.height} alt={t("phoneAlt", { name: theme.name })} loading="lazy" decoding="async" draggable={false} className="absolute inset-0 block size-full object-cover object-top" />
          </li>
        ) : null}
      </ul>
    </section>
  );
}

export async function ThemeFactsList({ theme }: { theme: ThemeEntry }) {
  const [locale, t, tStyles, tColors] = await Promise.all([getLocale(), getTranslations("themes.theme"), getTranslations("themes.styles"), getTranslations("themes.colors")]);
  const term = "text-ink-500";
  const value = "font-semibold text-ink-900";
  return (
    <dl aria-label={t("details")} className="grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-6 gap-y-3 text-[15px] leading-[1.7]">
      <dt className={term}>{t("trade")}</dt>
      <dd className={value}>{theme.niches[0]?.name ?? t("anyTrade")}</dd>
      <dt className={term}>{t("style")}</dt>
      <dd className={`${value} flex flex-wrap gap-x-3`}>
        {theme.facts.styles.map((style) => (
          <Link key={style} href={themesPath(locale, collectionPath(STYLE_COLLECTIONS[style]))} prefetch={false} className="underline decoration-ink-400/50 underline-offset-4 hover:decoration-current">
            {tStyles(style)}
          </Link>
        ))}
      </dd>
      <dt className={term}>{t("palette")}</dt>
      <dd className="flex items-center">
        <span aria-hidden className="flex gap-1.5">
          {theme.palette.map((color) => (
            <i key={color} className="block size-6 rounded-full shadow-[inset_0_0_0_1px_rgb(127_127_127/0.35)]" style={{ background: color }} />
          ))}
        </span>
        <span className="sr-only">{tColors(theme.facts.color)}</span>
      </dd>
    </dl>
  );
}

const HEADING = "text-[22px] leading-[1.5] font-bold text-ink-900";

/** The look in words, its own features, what every theme has, its pages, and what is only in the demo. */
export async function ThemeContents({ theme }: { theme: ThemeEntry }) {
  const [t, tStyleNotes, tFeatures, tNotes] = await Promise.all([
    getTranslations("themes.theme"),
    getTranslations("themes.styleNotes"),
    getTranslations("themes.features"),
    getTranslations("themes.featureNotes"),
  ]);
  const { features, styles } = theme.facts;
  return (
    <div className="grid min-w-0 gap-x-12 gap-y-11 md:grid-cols-2">
      <section>
        <h2 className={HEADING}>{t("about")}</h2>
        <p className="mt-2 text-[17px] leading-[1.8] text-pretty text-ink-600">{[...styles.map((style) => tStyleNotes(style)), t("aboutHome")].join(" ")}</p>
      </section>
      <section>
        <h2 className={HEADING}>{t("pages")}</h2>
        <ul className="mt-2 flex flex-wrap gap-x-5 text-[16px] leading-[1.9] text-ink-600">
          {theme.pages.map(({ slug }) => (
            <li key={slug}>{t(`pageNames.${slug}`)}</li>
          ))}
        </ul>
      </section>
      <section className="md:col-span-2">
        <h2 className={HEADING}>{t("has")}</h2>
        {features.length ? (
          <>
          <dl className="mt-3 mb-7 grid gap-x-12 gap-y-4 md:grid-cols-2">
            {features.map((feature) => (
              <div key={feature}>
                <dt className="text-[17px] leading-[1.6] font-semibold text-ink-900">{tFeatures(feature)}</dt>
                <dd className="text-[15.5px] leading-[1.7] text-ink-600">{tNotes(feature)}</dd>
              </div>
            ))}
          </dl>
            <h3 className="text-[15px] leading-[1.6] font-semibold text-ink-500">{t("everyTitle")}</h3>
          </>
        ) : null}
        <ul className="mt-2 grid gap-x-12 md:grid-cols-2">
          {everyThemeItems(theme.category).map((item) => (
            <li key={item} className="flex items-start gap-2.5 py-1.5 text-[16px] leading-[1.6] text-ink-700">
              <Check aria-hidden className="mt-1 size-[18px] flex-none text-teal-500 dark:text-ink-brand" />
              {t(`every.${item}`)}
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-card-sm bg-tint p-5 md:col-span-2 md:p-6">
        <h2 className="text-[17px] leading-[1.6] font-bold text-ink-900">{t("sampleTitle")}</h2>
        <p className="mt-1 max-w-[720px] text-[16px] leading-[1.8] text-pretty text-ink-600">{t("sample")}</p>
      </section>
    </div>
  );
}
