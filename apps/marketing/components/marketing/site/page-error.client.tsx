"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { CtaButton } from "./cta-button";

/**
 * A tallaby.com page that failed, in the visitor's language instead of Next's
 * English screen. "Try again" loads the page afresh: after a deploy the file
 * that failed may no longer exist, which `reset()` can't fix.
 */
export default function PageError({ error }: { error: Error }) {
  const t = useTranslations("common");

  React.useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-28 text-center">
      <h1 className="text-3xl font-extrabold text-ink-900">{t("pageErrorTitle")}</h1>
      <p className="mt-3 mb-8 text-neutral-600 dark:text-ink-700">{t("pageErrorBody")}</p>
      <CtaButton type="button" onClick={() => window.location.reload()}>
        {t("pageErrorCta")}
      </CtaButton>
    </section>
  );
}
