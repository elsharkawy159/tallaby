"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { nextPath, signInHref, type SignInPage } from "@/lib/auth/next-path.lib";
import { AUTH_LINK } from "./auth-parts";

/** `next`: where it leads when the address doesn't say it. */
type Props = { page: SignInPage; next?: string; className?: string; children: React.ReactNode };

function Keeping({ page, next: given = "", className, children }: Props) {
  const params = useSearchParams();
  const next = nextPath(params.get("next"), given);
  return (
    <Link href={signInHref(page, next || null, params.get("notice") === "ended")} className={cn(AUTH_LINK, className)}>
      {children}
    </Link>
  );
}

/** Between the sign-in pages, without losing where to go next or that the session ended. */
export function AuthLink(props: Props) {
  return (
    <Suspense
      fallback={
        <Link href={signInHref(props.page, props.next ?? null)} className={cn(AUTH_LINK, props.className)}>
          {props.children}
        </Link>
      }
    >
      <Keeping {...props} />
    </Suspense>
  );
}
