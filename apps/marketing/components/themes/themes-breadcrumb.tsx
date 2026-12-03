import { Fragment } from "react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ForwardChevron } from "@/components/marketing/site/direction-icons";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { breadcrumbSchema } from "@/lib/marketing/structured-data.lib";
import { themesPath, themesUrl } from "@/lib/themes/themes-urls.lib";

/** The pages above this one, as links and as structured data. `items` ends with the current page, which only the data names: it is the h1 below. */
export async function ThemesBreadcrumb({ items }: { items: { name: string; path: string }[] }) {
  const [locale, t, tMeta] = await Promise.all([getLocale(), getTranslations("themes.theme"), getTranslations("themes.meta")]);
  const all = [{ name: tMeta("siteName"), path: "/" }, ...items];
  return (
    <>
      <JsonLd data={breadcrumbSchema(all.map(({ name, path }) => ({ name, url: themesUrl(locale, path) })))} />
      <nav aria-label={t("breadcrumb")} className="flex flex-wrap items-center gap-x-2 text-sm text-ink-500">
        {all.slice(0, -1).map(({ name, path }, index) => (
          <Fragment key={path}>
            {index ? <ForwardChevron /> : null}
            <Link href={themesPath(locale, path)} className="inline-flex min-h-10 items-center underline-offset-4 hover:text-ink-900 hover:underline">
              {name}
            </Link>
          </Fragment>
        ))}
      </nav>
    </>
  );
}
