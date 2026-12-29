"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { nextPath, signInHref } from "@/lib/auth/next-path.lib";
import { AUTH_LINK } from "./auth-parts";

type Props = { page: "/login" | "/signup"; children: React.ReactNode };

function Keeping({ page, children }: Props) {
  const next = nextPath(useSearchParams().get("next"), "");
  return (
    <Link href={signInHref(page, next || null)} className={AUTH_LINK}>
      {children}
    </Link>
  );
}

/** From sign-in to sign-up and back, without losing where to go next. */
export function AuthLink(props: Props) {
  return (
    <Suspense
      fallback={
        <Link href={props.page} className={AUTH_LINK}>
          {props.children}
        </Link>
      }
    >
      <Keeping {...props} />
    </Suspense>
  );
}
