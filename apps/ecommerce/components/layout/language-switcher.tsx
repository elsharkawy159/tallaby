"use client";

import { useTransition } from "react";
import { Button } from "@workspace/ui/components/button";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useLocale } from "next-intl";
import { cn } from "@/lib/utils";
import { Globe } from "lucide-react";
import { resolveProductSlugForLocale } from "@/actions/i18n";
import { updatePreferences } from "@/actions/customer";
import type { ProductLocale } from "@/lib/product-translations";

interface LanguageSwitcherProps {
  /**
   * `topbar` renders just the other locale as a plain text link; `pill` renders
   * it as a translucent pill for dark surfaces.
   */
  variant?: "header" | "default" | "topbar" | "pill";
}

// Product slugs differ per locale, so the internal pathname alone can't be
// reused across locales the way every other route can — it needs the
// equivalent slug resolved from the database first.
const PRODUCT_PATH = /^\/products\/([^/]+)$/;

export function LanguageSwitcher({
  variant = "header",
}: LanguageSwitcherProps) {
  const router = useRouter();
  const pathname = usePathname();
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();

  function switchLocale(targetLocale: ProductLocale) {
    if (targetLocale === locale || isPending) return;

    // Best-effort: persists the choice for signed-in users so it survives to
    // their next session (e.g. transactional emails). No-ops silently for
    // guests, who have no profile row to update.
    updatePreferences({ preferredLanguage: targetLocale }).catch(() => {});

    const productMatch = pathname.match(PRODUCT_PATH);
    if (productMatch) {
      const currentSlug = productMatch[1] as string;
      startTransition(async () => {
        const translatedSlug = await resolveProductSlugForLocale(
          currentSlug,
          targetLocale
        );
        router.replace(
          translatedSlug ? `/products/${translatedSlug}` : "/products",
          { locale: targetLocale }
        );
      });
      return;
    }

    router.replace(pathname, { locale: targetLocale });
  }

  const locales: Array<{ code: ProductLocale; label: string }> = [
    { code: "ar", label: "عربي" },
    { code: "en", label: "English" },
  ];

  if (variant === "pill") {
    const other = locales.find((l) => l.code !== locale);
    if (!other) return null;
    return (
      <button
        type="button"
        lang={other.code}
        disabled={isPending}
        onClick={() => switchLocale(other.code)}
        className="flex cursor-pointer items-center gap-1.5 rounded-full border border-white/18 bg-white/10 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-white/18 disabled:opacity-60"
      >
        <Globe className="size-3.5" aria-hidden />
        {other.label}
      </button>
    );
  }

  if (variant === "topbar") {
    const other = locales.find((l) => l.code !== locale);
    if (!other) return null;
    return (
      <button
        type="button"
        lang={other.code}
        disabled={isPending}
        onClick={() => switchLocale(other.code)}
        className="cursor-pointer whitespace-nowrap hover:text-white hover:underline disabled:opacity-60"
      >
        {other.label}
      </button>
    );
  }

  const isHeader = variant === "header";

  return (
    <>
      {locales.map((l) => (
        <Button
          key={l.code}
          size="sm"
          variant={l.code === locale ? "default" : "ghost"}
          disabled={isPending}
          onClick={() => switchLocale(l.code)}
          className={cn(
            "h-8 shrink-0 px-2.5 text-xs rounded-md font-medium transition-all duration-200",
            isHeader ? "bg-gray-50/15" : "bg-gray-100",
            l.code === locale
              ? isHeader
                ? "bg-white text-black shadow-sm hover:bg-white cursor-default hidden"
                : "bg-primary text-primary-foreground shadow-sm hover:bg-primary"
              : isHeader
                ? "text-white hover:bg-white/20 hover:text-white"
                : "text-gray-700 hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-gray-700"
          )}
          aria-label={`Switch to ${l.label}`}
        >
          <Globe className="size-4" />
          {l.label}
        </Button>
      ))}
    </>
  );
}
