"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Play } from "lucide-react";
import { SellerButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import type { TutorialVideoId } from "@/lib/tutorials/tutorial-videos";
import { TutorialVideoDialog } from "./tutorial-video-dialog.client";

/**
 * "How to use" on the card of a page a tutorial Short teaches (ROADMAP.md F-97d), e.g. Cross-selling on
 * the product editor. A page's own video goes on its header instead: `<PageHeader video="T-09" />`.
 */
export function TutorialVideoButton({
  video,
  compact = false,
  className,
}: {
  video: TutorialVideoId;
  /** On phones (600px and below) show only the Play icon, for crowded bars. */
  compact?: boolean;
  className?: string;
}) {
  const t = useTranslations("tutorialVideos");
  const [open, setOpen] = useState(false);

  return (
    <TutorialVideoDialog
      video={video}
      open={open}
      onOpenChange={setOpen}
      trigger={
        <SellerButton
          variant="mini"
          size="xs"
          title={compact ? t("button") : undefined}
          // Small, with a soft brand yellow/orange border (owner, 2026-11-20; smaller and softer 2026-12-04).
          className={cn("h-[30px] gap-[5px] px-2.5 text-[12px] border-(--accent)/40 hover:border-(--accent)/70", "max-[600px]:h-9", compact && "max-[600px]:w-9 max-[600px]:px-0", className)}
        >
          {/* The play icon in its own small rounded square, so it reads as a video button (owner, 2026-11-18). */}
          <span aria-hidden className="grid size-[18px] shrink-0 place-items-center rounded-[5px] border border-(--s-field) bg-(--s-fill) text-(--s-ink)">
            <Play className="size-2! fill-current" />
          </span>
          <span className={cn(compact && "max-[600px]:sr-only")}>{t("button")}</span>
        </SellerButton>
      }
    />
  );
}
