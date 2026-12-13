import { getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import type { Storefront } from "@/lib/storefront.server";
import { StoreLogo } from "./store-logo";
import { CartSheet } from "./cart-sheet.client";
import { StorefrontLanguageSwitcher } from "./storefront-language.client";
import { storeSwitcherLanguages } from "@/lib/storefront-languages.server";
import s from "../storefront.module.css";

export async function StorefrontHeader({ store }: { store: Storefront }) {
  const [t, languages] = await Promise.all([getTranslations("storefront"), storeSwitcherLanguages(store)]);

  return (
    <header className={s.header} data-sf-header="">
      <div className={cn(s.wrap, s.headerRow)}>
        <Link
          href="/"
          className={s.brand}
          aria-label={t("homeLabel", { store: store.displayName })}
        >
          <StoreLogo name={store.displayName} logoUrl={store.logoUrl} />
          <span className="truncate">{store.displayName}</span>
        </Link>
        {languages.length > 1 && <StorefrontLanguageSwitcher languages={languages} />}
        <CartSheet />
      </div>
    </header>
  );
}
