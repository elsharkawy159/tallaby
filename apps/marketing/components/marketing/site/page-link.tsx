import * as React from "react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { isThemesPath, themesUrl } from "@/lib/themes/themes-urls.lib";

/**
 * A tallaby.com link whose page comes from a list: one of its own pages, or a
 * page of themes.tallaby.com ("/themes", "/themes/vella", "/collections/fashion"),
 * which is another host, so a plain link in the visitor's language. An absolute
 * address (apps.tallaby.com) is a plain link as it is.
 */
export function PageLink({ href, ...props }: React.ComponentProps<"a"> & { href: string }) {
  const locale = useLocale();
  if (/^https?:\/\//.test(href)) return <a href={href} {...props} />;
  return isThemesPath(href) ? <a href={themesUrl(locale, href)} {...props} /> : <Link href={href} {...props} />;
}
