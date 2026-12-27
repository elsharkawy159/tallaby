"use client";

import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { RotateCw } from "lucide-react";
import { Note, SellerButton } from "@/components/seller-ui";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** A list that couldn't be read, with a retry. Without `onRetry` it loads the page's data again. */
export function LoadError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useTranslations("developerApi");
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  return (
    <Note tone="danger">
      <span className="flex flex-wrap items-center justify-between gap-2">
        {message}
        <SellerButton variant="mini" size="xs" disabled={refreshing} onClick={onRetry ?? (() => startTransition(() => router.refresh()))}>
          <RotateCw className={cn(refreshing && "animate-spin")} aria-hidden />
          {t("retry")}
        </SellerButton>
      </span>
    </Note>
  );
}
