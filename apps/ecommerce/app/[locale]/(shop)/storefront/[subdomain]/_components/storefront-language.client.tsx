"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Globe } from "lucide-react";
import { useLocale } from "next-intl";
import { resolveProductSlugForLocale } from "@/actions/i18n";
import { updatePreferences } from "@/actions/customer";
import { storeLocalePath } from "@workspace/lib/storefront";
import { languageName } from "@workspace/lib/i18n/store-languages";
import { useStoreDefaultLocale } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import s from "../storefront.module.css";

const LABELS: Record<string, string> = { ar: "عربي", en: "English" };

/** A language's name in itself ("Français"); Arabic and English keep their short labels. */
const labelOf = (code: string) => LABELS[code] ?? languageName(code as Parameters<typeof languageName>[0], code);

// Product slugs differ per locale, so product pages need the other slug.
const PRODUCT_PATH = /^\/products\/([^/]+)\/?$/;

/**
 * Switches the storefront language. Works from the address-bar path (`/`,
 * `/en/products/x`, `/ar/products/x` on an English store, `/fr/x`), not the
 * rewritten internal one, so it uses a full navigation: the page's
 * `lang`/`dir` change with it.
 *
 * `languages`: the store's routable languages (Arabic/English and its other
 * ready languages, F-144a). Two languages are a toggle, as before; more are a
 * small menu of their names in their own language.
 *
 * `site`: inside a builder header (`languageSwitcher` node), it takes the
 * header's colours instead of the default chrome's bordered pill, and shows
 * only the globe on phones.
 */
export function StorefrontLanguageSwitcher({
  variant = "chrome",
  languages = routing.locales,
}: {
  variant?: "chrome" | "site";
  languages?: readonly string[];
}) {
  const locale = useLocale();
  // The store's unprefixed language: "/x" is English on an English store, Arabic otherwise.
  const storeDefault = useStoreDefaultLocale();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const options = [...new Set(languages)];

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  function switchTo(target: string) {
    setOpen(false);
    // Best-effort: remembered for signed-in shoppers; a no-op for guests. Only
    // Arabic and English: the preference also picks the language of emails.
    if (target === "ar" || target === "en") updatePreferences({ preferredLanguage: target }).catch(() => {});

    startTransition(async () => {
      const { pathname, search, hash } = window.location;
      // Any of the store's prefixes may be in the address ("/en/x" on an Arabic store, "/ar/x" on an English one, "/fr/x").
      const prefixes = [...new Set([...routing.locales, ...options])].join("|");
      let path = pathname.replace(new RegExp(`^/(?:${prefixes})(?=/|$)`), "") || "/";

      const product = path.match(PRODUCT_PATH);
      if (product?.[1]) {
        const slug = await resolveProductSlugForLocale(decodeURIComponent(product[1]), target, locale);
        path = slug ? `/products/${encodeURIComponent(slug)}` : "/";
      }

      window.location.assign(`${storeLocalePath(target, path, storeDefault)}${search}${hash}`);
    });
  }

  const buttonClass =
    variant === "site"
      ? "inline-flex h-10 items-center gap-1.5 rounded-full px-2.5 text-sm font-medium hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--sf-brand) disabled:opacity-60"
      : s.iconButton;

  if (options.length <= 2) {
    // Arabic ↔ English exactly as before; a store whose two languages include another one toggles between them.
    const target = options.find((code) => code !== locale) ?? (locale === "ar" ? "en" : "ar");
    return (
      <button type="button" lang={target} onClick={() => switchTo(target)} disabled={isPending} className={buttonClass}>
        <Globe className="size-4" aria-hidden />
        <span className={variant === "site" ? "max-sm:sr-only" : undefined}>{labelOf(target)}</span>
      </button>
    );
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        disabled={isPending}
        className={buttonClass}
      >
        <Globe className="size-4" aria-hidden />
        <span lang={locale} className={variant === "site" ? "max-sm:sr-only" : undefined}>
          {labelOf(locale)}
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-1 min-w-36 rounded-lg border border-[var(--sf-line,#e5e5e5)] bg-[var(--sf-paper,#fff)] py-1 text-sm text-[var(--sf-ink,#111)] shadow-lg"
        >
          {options.map((code) => (
            <button
              key={code}
              type="button"
              role="menuitemradio"
              aria-checked={code === locale}
              lang={code}
              dir="auto"
              onClick={() => (code === locale ? setOpen(false) : switchTo(code))}
              className="block w-full px-3 py-2 text-start hover:bg-black/5 aria-checked:font-semibold"
            >
              {labelOf(code)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
