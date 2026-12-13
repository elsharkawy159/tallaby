import { getTranslations } from "next-intl/server";
import { localize, type AppCategory, type AppManifest } from "@workspace/apps";
import { appMetaDescription, categoryApps, categoryMetaDescription } from "./apps-seo.lib";

/** The meta descriptions of app and category pages, in the page's language; the page's structured data reads the same text. */

export async function appDescription(app: AppManifest, locale: string): Promise<string> {
  const t = await getTranslations({ locale, namespace: "apps" });
  return appMetaDescription({
    app,
    locale,
    maker: app.kind === "integration" ? t("meta.appConnects", { vendor: localize(app.vendor, locale) }) : t("meta.appMaker"),
    categoryText: t(`categories.${app.category}.text`),
    closing: t("meta.closing"),
  });
}

export async function categoryDescription(category: AppCategory, locale: string): Promise<string> {
  const t = await getTranslations({ locale, namespace: "apps" });
  return categoryMetaDescription({
    locale,
    text: t(`categories.${category}.text`),
    names: categoryApps(category).map(({ name }) => localize(name, locale)),
    intro: (apps) => t("meta.categoryApps", { apps }),
    closing: t("meta.closing"),
  });
}
