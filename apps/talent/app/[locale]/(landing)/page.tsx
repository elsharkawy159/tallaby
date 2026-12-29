import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { resolveLocale } from "@/i18n/routing";
import { publicMetadata } from "@/lib/public/public.lib";
import { Home } from "./home";
import { readHome } from "./home.data";
import { Landing } from "./landing";
import { landingMetadata } from "./landing.lib";

/** Which of the two pages it is depends on what is approved, so it is read first. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const [home, locale] = await Promise.all([readHome(), getLocale().then(resolveLocale)]);
  if (!home) return landingMetadata(locale);
  const t = await getTranslations("home");
  return publicMetadata({ path: "/", locale, title: t("metaTitle"), description: t("metaDescription"), index: true });
}

/** The marketplace, once it has something to show. Until then, the page for freelancers (design §4 and §11). */
export default async function HomePage() {
  const home = await readHome();
  return home ? <Home {...home} /> : <Landing />;
}
