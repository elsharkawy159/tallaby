"use client";

import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { souqOtherLanguageHref } from "@/lib/souq/souq-seo.lib";

type Props = { label: string; ariaLabel: string; className?: string };

const DEFAULT_CLASS =
  "ms-auto inline-flex h-9 shrink-0 items-center rounded-lg px-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground md:order-last";

/**
 * The header's language link (F-118g, audit H2): the same Souq page in the
 * other language, keeping the query Souq understands (filters, sort, page,
 * search; never utm_*). A plain <a>: the whole page changes language. On a
 * prerendered page the query arrives after hydration (the fallback has the path).
 */
export function SouqLanguageLink(props: Props) {
  return (
    <Suspense fallback={<LanguageAnchor {...props} search={null} />}>
      <WithQuery {...props} />
    </Suspense>
  );
}

function WithQuery(props: Props) {
  const search = useSearchParams();
  return <LanguageAnchor {...props} search={new URLSearchParams(search.toString())} />;
}

function LanguageAnchor({ label, ariaLabel, className, search }: Props & { search: URLSearchParams | null }) {
  const { locale, href } = souqOtherLanguageHref(usePathname(), search);
  return (
    <a
      href={href}
      hrefLang={locale}
      lang={locale}
      title={ariaLabel}
      className={className ?? DEFAULT_CLASS}
    >
      {label}
    </a>
  );
}
