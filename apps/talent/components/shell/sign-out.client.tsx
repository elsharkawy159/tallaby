"use client";

import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { signOut } from "@/actions/auth";
import { forgetSavedChanges } from "@/lib/saved-changes.client";

export function SignOutButton({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          forgetSavedChanges();
          await signOut();
        })
      }
      className={cn("inline-flex cursor-pointer items-center gap-2 text-[13px] font-semibold transition-colors duration-150 disabled:opacity-60 [&_svg]:size-[18px] [&_svg]:shrink-0", className)}
    >
      <LogOut aria-hidden className="rtl:-scale-x-100" />
      <span>{t("signOut")}</span>
    </button>
  );
}
