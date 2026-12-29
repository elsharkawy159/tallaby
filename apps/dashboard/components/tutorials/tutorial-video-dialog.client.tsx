"use client";

import { useTranslations } from "next-intl";
import { Modal } from "@/components/seller-ui/modal.client";
import { TUTORIAL_VIDEOS, tutorialEmbedUrl, type TutorialVideoId } from "@/lib/tutorials/tutorial-videos";

/**
 * A tutorial Short in a dialog (ROADMAP.md F-97d), where it autoplays with sound (never muted; the
 * click's user activation is delegated to the iframe through `allow="autoplay"`). The iframe only
 * exists while the dialog is open, so closing it stops the video.
 */
export function TutorialVideoDialog({
  video,
  open,
  onOpenChange,
  trigger,
  footer,
}: {
  video: TutorialVideoId;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const t = useTranslations("tutorialVideos");
  const src = tutorialEmbedUrl(TUTORIAL_VIDEOS[video].youtubeId);
  if (!src) return null;
  const title = t(`titles.${video}`);

  return (
    <Modal open={open} onOpenChange={onOpenChange} width={380} title={title} trigger={trigger} footer={footer}>
      {open && (
        <div className="mx-auto aspect-[9/16] w-full max-w-[calc(66dvh*9/16)] overflow-hidden rounded-2xl bg-black">
          <iframe
            src={src}
            title={title}
            className="size-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}
    </Modal>
  );
}
