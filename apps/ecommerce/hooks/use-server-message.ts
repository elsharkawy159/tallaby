"use client";

import { useCallback } from "react";
import { useLocale } from "next-intl";
import { readableMessage } from "@/lib/server-message.lib";

/** `say(result.error, t("failed"))`: the server's answer when the shopper can read it, else the page's own words. */
export function useServerMessage() {
  const locale = useLocale();
  return useCallback(
    (message: string | null | undefined, fallback: string, known?: Record<string, string>) => readableMessage(message, fallback, locale, known),
    [locale],
  );
}
