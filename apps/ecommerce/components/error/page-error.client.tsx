"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * A store page that failed. The shopper stays on the store, in its language,
 * with a way on, instead of Next's English fallback. "Try again" loads the page
 * afresh: after a deploy the failed file may no longer exist, which `retry()` can't fix.
 */
export default function PageError({ error }: { error: unknown }) {
  const t = useTranslations("storefront");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-20 text-center">
      <h1 className="text-2xl font-bold md:text-3xl">{t("pageErrorTitle")}</h1>
      <p className="mt-2 opacity-80">{t("pageErrorBody")}</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex h-11 cursor-pointer items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground"
        >
          {t("pageErrorCta")}
        </button>
        <Link href="/" className="inline-flex h-11 items-center font-semibold underline underline-offset-4">
          {t("pageNotFoundCta")}
        </Link>
      </div>
    </section>
  );
}
