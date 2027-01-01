"use client";

import { useTransition } from "react";
import { Languages } from "lucide-react";
import { useLocale } from "next-intl";
// eslint-disable-next-line no-restricted-imports -- the address already has its language
import { useRouter } from "next/navigation";
import { setLocale } from "@/actions/locale";
import { getPathname, usePathname } from "@/i18n/navigation";

/** Remembers the choice first (the proxy reads it), then opens the same page in that language. */
export function LanguageSwitch() {
  const other = useLocale() === "ar" ? "en" : "ar";
  const pathname = usePathname();
  const router = useRouter();
  const [pending, start] = useTransition();
  const change = () =>
    start(async () => {
      await setLocale(other);
      router.replace(`${getPathname({ href: pathname, locale: other })}${window.location.search}`);
    });
  return (
    <button type="button" lang={other} disabled={pending} onClick={change} className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[11px] px-2.5 text-[13px] font-semibold text-(--s-muted) hover:bg-(--s-hover) hover:text-(--s-ink) disabled:opacity-60 [&_svg]:size-[18px]">
      <Languages aria-hidden />
      {other === "ar" ? "العربية" : "English"}
    </button>
  );
}
