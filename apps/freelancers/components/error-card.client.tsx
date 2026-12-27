"use client";

import { useEffect } from "react";
import { RotateCw, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { SUPPORT_WHATSAPP_URL } from "@workspace/lib/support/contact";
import { Button, Card, EmptyState } from "@/components/ui";

/** A page that failed to load, with a retry. For every error.tsx. */
export function ErrorCard({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations("errorPages");
  const tCommon = useTranslations("common");
  const tPaused = useTranslations("paused");

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="grid min-h-[60dvh] place-items-center p-4">
      <Card className="w-full max-w-[460px]">
        <EmptyState
          icon={TriangleAlert}
          title={t("errorTitle")}
          description={t("errorBody")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="solid" onClick={() => retry()}>
                <RotateCw aria-hidden />
                {tCommon("retry")}
              </Button>
              <Button asChild variant="outline">
                <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
                  {tPaused("contact")}
                </a>
              </Button>
            </div>
          }
        />
      </Card>
    </div>
  );
}
