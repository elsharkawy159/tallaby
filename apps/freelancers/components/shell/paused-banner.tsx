import { PauseCircle } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { OwnFreelancer } from "@workspace/lib/freelancers/server";
import { SUPPORT_WHATSAPP_URL } from "@workspace/lib/support/contact";
import { Button } from "@/components/ui";
import { PauseButton } from "./pause-button.client";

/** On every page while sellers can't see the freelancer: who paused it, and what to do. */
export async function PausedBanner({ freelancer }: { freelancer: OwnFreelancer }) {
  if (freelancer.status !== "paused") return null;
  const t = await getTranslations("paused");
  const byAdmin = freelancer.pausedBy === "admin";
  return (
    <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-(--s-line) bg-accent-soft px-(--s-pad-page) py-2.5 text-[13px] font-medium text-accent-ink max-[600px]:px-3 min-[1021px]:rounded-t-3xl">
      <span className="flex min-w-0 flex-1 basis-64 items-start gap-2">
        <PauseCircle aria-hidden className="mt-[3px] size-4 shrink-0" />
        <span className="min-w-0 break-words">{byAdmin ? t("admin", { reason: freelancer.pauseReason ?? "" }) : t("self")}</span>
      </span>
      {byAdmin ? (
        <Button asChild variant="outline" size="sm">
          <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
            {t("contact")}
          </a>
        </Button>
      ) : (
        <PauseButton paused variant="outline" size="sm" />
      )}
    </div>
  );
}
