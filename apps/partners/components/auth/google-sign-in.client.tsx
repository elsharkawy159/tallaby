"use client";

import { useTranslations } from "next-intl";
import { GoogleButton } from "@workspace/ui/components/google-button";
import { continueWithGoogle } from "@/actions/auth";
import { currentNext } from "@/lib/auth/current-next.client";
import { useServerAction } from "@/lib/use-server-action.client";
import { AuthErrorNote } from "./auth-message.client";

/** The Google button, and the "or with email" line under it. `next` when the address doesn't say where it leads. `onLeave` runs before the page is left. */
export function GoogleSignIn({ next, onLeave }: { next?: string; onLeave?: () => void }) {
  const t = useTranslations("auth");
  const { pending, result, run } = useServerAction(continueWithGoogle, { error: "generic" });
  return (
    <>
      <GoogleButton
        loading={pending}
        onClick={() => {
          onLeave?.();
          run(next ?? currentNext());
        }}
        className="h-[50px] w-full rounded-[14px] border-(--s-field) bg-(--s-surface) text-[15px] font-semibold text-(--s-text) hover:border-(--s-outline-hover) hover:bg-(--s-surface)"
      >
        {t("google")}
      </GoogleButton>
      <AuthErrorNote error={result?.error} />
      <div className="flex items-center gap-3 text-[12.5px] text-(--s-faint) before:h-px before:flex-1 before:bg-(--s-field) after:h-px after:flex-1 after:bg-(--s-field)">{t("or")}</div>
    </>
  );
}
