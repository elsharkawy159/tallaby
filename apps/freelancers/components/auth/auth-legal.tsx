import { getLocale, getTranslations } from "next-intl/server";
import { localePath, resolveLocale } from "@/i18n/routing";

/** The terms line, linking to the legal pages on tallaby.com. */
export async function AuthLegal() {
  const [t, locale] = await Promise.all([getTranslations("auth"), getLocale()]);
  const link = (path: string) =>
    function LegalLink(text: React.ReactNode) {
      return (
        <a href={`https://tallaby.com${localePath(path, resolveLocale(locale))}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-(--s-link) hover:underline">
          {text}
        </a>
      );
    };
  return <p className="text-center text-xs leading-[1.7] text-(--s-faint)">{t.rich("legal", { terms: link("/terms"), privacy: link("/privacy") })}</p>;
}
