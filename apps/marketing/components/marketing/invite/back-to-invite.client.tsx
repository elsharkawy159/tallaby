"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";

const KEPT = "tallaby_invite";
const isToken = (value: string | null | undefined): value is string => /^[\w-]+$/.test(value ?? "");

/** The token of the page that is open, only from its address. */
export const tokenHere = () => /\/invite\/([\w-]+)/.exec(window.location.pathname)?.[1] ?? "";

/** Keeps the token in this tab while they are at Google. Throws when the browser keeps nothing. */
export const keepToken = (token: string) => sessionStorage.setItem(KEPT, token);

export function BackToInvite() {
  const t = useTranslations("invite.back");
  const locale = useLocale();
  const [lost, setLost] = React.useState(false);

  React.useEffect(() => {
    let token: string | null = null;
    try {
      token = sessionStorage.getItem(KEPT);
      sessionStorage.removeItem(KEPT);
    } catch {
      // The browser keeps nothing: they open the link again.
    }
    if (isToken(token)) window.location.replace(`${locale === "ar" ? "" : `/${locale}`}/invite/${token}`);
    else setLost(true);
  }, [locale]);

  return (
    <p role="status" className="py-6 text-center text-[15px] leading-[1.7] text-ink-700">
      {t(lost ? "lost" : "title")}
    </p>
  );
}
