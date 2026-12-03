import type { Metadata } from "next";
import { redirect } from "@/i18n/navigation";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { db, eq, sellers } from "@workspace/db";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import { toPhoneCountry } from "@workspace/lib/sellers/phone";
import { createClient } from "@/supabase/server";
import { STORE_INDUSTRIES } from "@/lib/stores/industries.lib";
import { nicheChoices } from "@/lib/stores/niche-choices.lib";
import { SignupForm } from "./signup.client";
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
 * Two-step seller signup (PLAN.md §6.1). Step 1, signed out: the account
 * (Google, or email + password). Step 2, signed in without a seller row
 * (after step 1, or an existing customer): the store (address, industry,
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
  // The visitor's country by IP picks the phone code (Egypt: +20). Only a default they can change,
  // so Cloudflare's header is fine here even where it isn't trusted.
  const requestHeaders = await headers();
  return (
    <SignupForm
      // Remounts (fresh form and schema) when step 1 signs the user in.
      key={user ? "store" : "account"}
      signedInEmail={user ? (user.email ?? "") : null}
      initialError={error && KNOWN_ERRORS.has(error) ? (error as "subdomainTaken" | "generic") : null}
      initialSubdomain={prefill ?? ""}
      afterSignup={afterSignup}
      phoneCountry={toPhoneCountry(getClientCountry(requestHeaders) ?? requestHeaders.get("cf-ipcountry"))}
      // Step 2's niche chips per industry, in the page's language (none for typed text).
      nicheOptions={user ? nicheChoices(STORE_INDUSTRIES.map((industry) => industry.id), await getLocale()) : {}}
    />
  );
}
