"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { fieldBoxClass } from "./fields";

export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  const t = useTranslations("auth");
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className={cn(fieldBoxClass, className)}>
      <input
        type={shown ? "text" : "password"}
        dir="ltr"
        maxLength={72}
        className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-sm text-(--s-text) outline-none rtl:text-right"
        {...props}
      />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? t("hidePassword") : t("showPassword")}
        aria-pressed={shown}
        className="grid h-full w-11 shrink-0 cursor-pointer place-items-center text-(--s-subtle) transition-colors hover:text-(--s-ink)"
      >
        <Icon className="size-[18px]" />
      </button>
    </div>
  );
}
