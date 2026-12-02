import type { SouqLocale } from "./souq-links.lib";
import type { SouqShareImage } from "./souq-meta.lib";
import { souqOrigin } from "@workspace/lib/storefront/platform-hosts";

export const SOUQ_SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const;
export const SOUQ_SHARE_IMAGE_TEAL = "#145163";
export const SOUQ_SHARE_IMAGE_AMBER = "#fdad28";

const ALT: Record<SouqLocale, string> = {
  ar: "سوق طلبي: تسوّق من متاجر مصرية في مكان واحد",
  en: "Tallaby Souq: shop from Egyptian stores in one place",
};

/** The default Souq share card (route `app/[locale]/(souq)/souq-site/og-image`), absolute on the Souq origin. */
export function souqDefaultShareImage(locale: SouqLocale, origin: string = souqOrigin()): SouqShareImage {
  return {
    url: `${origin}${locale === "en" ? "/en" : ""}/og-image`,
    ...SOUQ_SHARE_IMAGE_SIZE,
    type: "image/png",
    alt: ALT[locale],
  };
}
