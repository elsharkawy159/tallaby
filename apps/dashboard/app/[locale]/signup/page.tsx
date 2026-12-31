import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "@/i18n/navigation";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { db, eq, sellers } from "@workspace/db";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import { toPhoneCountry } from "@workspace/lib/sellers/phone";
import { createClient } from "@/supabase/server";
import { AuthSkeleton } from "../login/auth-ui";
import { SignupForm } from "./signup.client";
import { StoreSetup } from "./store-setup.client";
import { afterSignupPath } from "./signup.dto";
import { savedPartnerCode } from "./partner-code.server";
import { cleanSubdomainPrefill, readSignupPrefillCookie } from "./signup-intent.server";

export const instant = true;

type SearchParams = { error?: string; subdomain?: string; next?: string };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("signup");
  return { title: t("title"), robots: { index: false } };
}

const KNOWN_ERRORS = new Set(["subdomainTaken", "generic"]);

/**
 * Seller signup (PLAN.md §6.1). Signed out: the account (Google, or email +
 * password). Signed in without a seller row (after that, or an existing
 * customer): the store, in one form; then the dashboard home. Existing
 * sellers go straight there. The shell is the form's skeleton; the session,
 * the redirect for existing sellers and the right form stream in.
 */
export default function SignupPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <SignupContent searchParams={searchParams} />
    </Suspense>
  );
}

async function SignupContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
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
  // The visitor's country by IP picks the phone code (Egypt: +20). Only a default they can change,
  // so Cloudflare's header is fine here even where it isn't trusted.
  const requestHeaders = await headers();
  return (
    <StoreSetup
      {...shared}
      signedInEmail={user.email ?? ""}
      partnerCode={await savedPartnerCode(user)}
      phoneCountry={toPhoneCountry(getClientCountry(requestHeaders) ?? requestHeaders.get("cf-ipcountry"))}
    />
  );
}
