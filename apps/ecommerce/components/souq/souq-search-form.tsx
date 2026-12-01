import { Suspense } from "react";
import { ChevronDownIcon, SearchIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { souqHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import {
  SouqSearchInput,
  SouqSearchInputField,
  SouqSearchScope,
  SouqSearchScopeField,
  type SouqScopeOption,
} from "./souq-search-input.client";

/**
 * A plain GET form to /search, so it works before hydration. Only the field
 * and the department scope (md+) are client components, to show the current
 * `q` and `dept`.
 */
export async function SouqSearchForm({ locale, scopes }: { locale: SouqLocale; scopes: SouqScopeOption[] }) {
  const t = await getTranslations("souq.search");
  const scopeProps = { label: t("scope"), allLabel: t("scopeAll"), options: scopes };
  return (
    <form
      action={souqHref(locale, "/search")}
      method="get"
      role="search"
      className="flex h-11 w-full overflow-hidden rounded-[10px] bg-white ring-(--souq-deal) focus-within:ring-2"
    >
      {scopes.length > 0 ? (
        <div className="relative hidden w-32 shrink-0 border-e border-(--souq-line) bg-[#eef1f2] md:block lg:w-40">
          <Suspense fallback={<SouqSearchScopeField {...scopeProps} />}>
            <SouqSearchScope {...scopeProps} />
          </Suspense>
          <ChevronDownIcon
            className="pointer-events-none absolute end-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#33434b]"
            aria-hidden
          />
        </div>
      ) : null}
      <label htmlFor="souq-search" className="sr-only">
        {t("label")}
      </label>
      <Suspense fallback={<SouqSearchInputField placeholder={t("placeholder")} />}>
        <SouqSearchInput placeholder={t("placeholder")} />
      </Suspense>
      <button
        type="submit"
        aria-label={t("submit")}
        className="flex w-12 shrink-0 items-center justify-center bg-(--souq-deal) text-[#1b1404] transition hover:brightness-95 md:w-14"
      >
        <SearchIcon className="size-5" strokeWidth={2.4} aria-hidden />
      </button>
    </form>
  );
}
