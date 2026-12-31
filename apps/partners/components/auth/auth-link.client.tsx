"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { nextPath, signInHref, type SignInPage } from "@/lib/auth/next-path.lib";
import { AUTH_LINK } from "./auth-parts";

/** `always`: the page opens for somebody who is signed in too. */
type Props = { page: SignInPage; always?: boolean; className?: string; children: React.ReactNode };

function Keeping({ page, always = false, className, children }: Props) {
  const params = useSearchParams();
  const next = nextPath(params.get("next"), "");
  return (
    <Link href={signInHref(page, next || null, always || params.get("notice") === "ended")} className={cn(AUTH_LINK, className)}>
      {children}
    </Link>
  );
}

/** Between the sign-in pages, without losing where to go next or that the session ended. */
export function AuthLink(props: Props) {
  return (
    <Suspense
      fallback={
        <Link href={props.page} className={cn(AUTH_LINK, props.className)}>
          {props.children}
        </Link>
      }
    >
      <Keeping {...props} />
    </Suspense>
  );
}
