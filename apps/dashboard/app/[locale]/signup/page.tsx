import type { Metadata } from "next";
import { redirect } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { db, eq, sellers } from "@workspace/db";
import { createClient } from "@/supabase/server";
import { STORE_INDUSTRIES } from "@/lib/stores/industries.lib";
import { nicheChoices } from "@/lib/stores/niche-choices.lib";
import { SignupForm } from "./signup.client";
import { StoreSetup } from "./store-setup.client";
import { afterSignupPath } from "./signup.dto";
import { cleanSubdomainPrefill, readSignupPrefillCookie } from "./signup-intent.server";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("signup");
  return { title: t("title"), robots: { index: false } };
}

const KNOWN_ERRORS = new Set(["subdomainTaken", "generic"]);

/**
 * Seller signup (PLAN.md §6.1). Signed out: the account (Google, or email +
 * password). Signed in without a seller row (after that, or an existing
 * customer): the store, in two steps (industry; then brand name, address and
 * phone). Existing sellers go straight to the dashboard.
 */
export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; subdomain?: string; next?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error, subdomain, next } = await searchParams;
  const afterSignup = afterSignupPath(next);

  if (user) {
    const [seller] = await db.select({ id: sellers.id }).from(sellers).where(eq(sellers.id, user.id)).limit(1);
    if (seller) redirect({ href: afterSignup ?? "/", locale: await getLocale() });
  }

  // Pre-filled from the marketing site's "claim your link" forms, carried over
  // step 1 by a cookie or the email signup's user_metadata; still checked live and on submit.
  const prefill =
    cleanSubdomainPrefill(subdomain) ??
    (user ? ((await readSignupPrefillCookie()) ?? cleanSubdomainPrefill(user.user_metadata?.signup_subdomain)) : null);
  const shared = {
    initialError: error && KNOWN_ERRORS.has(error) ? (error as "subdomainTaken" | "generic") : null,
    initialSubdomain: prefill ?? "",
    afterSignup,
  };
  if (!user) return <SignupForm {...shared} />;
  return (
    <StoreSetup
      {...shared}
      signedInEmail={user.email ?? ""}
      // Niche chips per industry, in the page's language (none for typed text).
      nicheOptions={nicheChoices(STORE_INDUSTRIES.map((industry) => industry.id), await getLocale())}
    />
  );
}
