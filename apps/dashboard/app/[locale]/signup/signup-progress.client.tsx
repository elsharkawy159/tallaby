"use client";

import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

const TOTAL = 3;

/** Signup's three steps: the account, what the store sells, the store's details. */
export function SignupProgress({ step }: { step: 1 | 2 | 3 }) {
  const t = useTranslations("signup");
  return (
    <div>
      <p className="sr-only">{t("stepOf", { step, total: TOTAL })}</p>
      <div aria-hidden className="flex gap-1.5">
        {Array.from({ length: TOTAL }, (_, i) => (
          <i
            key={i}
            className={cn(
              "h-1 flex-1 rounded-full transition-colors duration-300 motion-reduce:transition-none",
              i < step ? "bg-(--s-primary)" : "bg-(--s-field)",
            )}
          />
        ))}
      </div>
    </div>
  );
}
