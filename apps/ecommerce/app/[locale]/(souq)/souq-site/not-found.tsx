import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { souqHref } from "@/lib/souq/souq-links.lib";

/** An unknown or empty category, or a store that isn't on Souq. */
export default async function SouqNotFound() {
  const [t, locale] = await Promise.all([getTranslations("souq.notFound"), getLocale()]);
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-20 text-center">
      <h1 className="text-2xl font-bold md:text-3xl">{t("title")}</h1>
      <p className="mt-2 text-muted-foreground">{t("body")}</p>
      <Link
        href={souqHref(locale === "en" ? "en" : "ar", "/")}
        className="mt-8 inline-flex h-11 items-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground"
      >
        {t("cta")}
      </Link>
    </main>
  );
}
