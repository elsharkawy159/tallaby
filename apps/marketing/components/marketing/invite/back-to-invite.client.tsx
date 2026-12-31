"use client";

import * as React from "react";
import { useLocale, useTranslations } from "next-intl";

const KEPT = "tallaby_invite";
const isToken = (value: string | null | undefined): value is string => /^[\w-]+$/.test(value ?? "");

/** The token of the page that is open, only from its address. */
export const tokenHere = () => /\/invite\/([\w-]+)/.exec(window.location.pathname)?.[1] ?? "";

/** Keeps the token in this tab while they are at Google. Throws when the browser keeps nothing. */
export const keepToken = (token: string) => sessionStorage.setItem(KEPT, token);

/** The kept token, which is gone from the tab after that. */
export function takeToken(): string | null {
  try {
    const token = sessionStorage.getItem(KEPT);
    sessionStorage.removeItem(KEPT);
    return token;
  } catch {
    // The browser keeps nothing.
    return null;
  }
}

const UNFINISHED = "#google-unfinished";

/** Whether they came back from Google without signing in. True once: the address is clean after that. */
export function cameBackUnfinished(): boolean {
  if (window.location.hash !== UNFINISHED) return false;
  window.history.replaceState(null, "", window.location.pathname);
  return true;
}

export function BackToInvite() {
  const t = useTranslations("invite.back");
  const locale = useLocale();
  const [lost, setLost] = React.useState(false);

  React.useEffect(() => {
    const token = takeToken();
    const unfinished = new URLSearchParams(window.location.search).get("google") === "unfinished";
    if (isToken(token)) window.location.replace(`${locale === "ar" ? "" : `/${locale}`}/invite/${token}${unfinished ? UNFINISHED : ""}`);
    else setLost(true);
  }, [locale]);

  return (
    <p role="status" className="py-6 text-center text-[15px] leading-[1.7] text-ink-700">
      {t(lost ? "lost" : "title")}
    </p>
  );
}
