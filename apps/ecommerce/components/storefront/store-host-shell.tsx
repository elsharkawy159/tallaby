import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { getRequestStoreSubdomain, getStorefrontBySubdomain } from "@/lib/storefront.server";
import { StorefrontShell } from "@/app/[locale]/(shop)/storefront/[subdomain]/_components/storefront-shell";

/**
 * Pages a store host shares with the marketplace (orders, profile, checkout,
 * sign-in, policies): on a store's website they wear that store's header,
 * footer and design system; anywhere else, `fallback` (Tallaby's chrome).
 * The store comes from the request host only.
 *
 * The host is request data, so the shell streams in <Suspense> (Cache
 * Components): the page's static shell is this empty frame, and the page
 * below may read cookies and headers without its own boundary. These pages
 * are per visitor (cart, orders, account) and never cached.
 */
export function StoreHostShell(props: StoreHostShellProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
      <StoreHostShellContent {...props} />
    </Suspense>
  );
}

type StoreHostShellProps = {
  locale: string;
  fallback: (children: ReactNode) => ReactNode;
  children: ReactNode;
};

async function StoreHostShellContent({ locale, fallback, children }: StoreHostShellProps) {
  // Request-time work from here on (the chrome reads the clock: footer year, trial days).
  await connection();
  const subdomain = await getRequestStoreSubdomain();
  const store = subdomain ? await getStorefrontBySubdomain(subdomain) : null;
  if (!store) return fallback(children);
  return (
    <StorefrontShell store={store} locale={locale} shared>
      {children}
    </StorefrontShell>
  );
}
