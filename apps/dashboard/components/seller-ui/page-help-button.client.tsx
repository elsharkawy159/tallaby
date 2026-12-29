"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { CirclePlay } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { docsUrl } from "@workspace/lib/docs/docs-links";
import { usePathname } from "@/i18n/navigation";
import { pageDocsPath } from "@/lib/docs/page-help.lib";
import type { TutorialVideoId } from "@/lib/tutorials/tutorial-videos";
import { useMateStore } from "@/stores/mate.store";
import { SellerButton } from "./buttons";

// Loaded on the first click: most visits never open a video.
const TutorialVideoDialog = dynamic(() => import("@/components/tutorials/tutorial-video-dialog.client").then((m) => m.TutorialVideoDialog), {
  ssr: false,
});

/** 40px round with only the icon on phones. */
const BUTTON = "print:hidden max-[720px]:size-10 max-[720px]:px-0";

/**
 * The page header's "How to use" (owner, 2026-12-29, F-191; docs/dashboard-ux-map.md §6 #24, F-145g).
 * With a `video` it plays the page's tutorial, with the written guide under it. Without one it opens
 * Tallaby Mate while it is on (the panel shows this page's guide and ready questions), else the page's
 * docs page in a new tab. Nothing on a page with neither. A client island: the header around it stays
 * static. Render it under <Suspense> (usePathname suspends on a dynamic route while prerendering).
 */
export function PageHelpButton({ video }: { video?: TutorialVideoId }) {
  const t = useTranslations("pageHelp");
  const locale = useLocale();
  const docsPath = pageDocsPath(usePathname());
  const mateAvailable = useMateStore((state) => state.available);
  const openMate = useMateStore((state) => state.setOpen);
  const [videoOpen, setVideoOpen] = useState(false);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const guideHref = docsPath ? docsUrl(docsPath, locale) : null;

  const label = (
    <>
      <CirclePlay aria-hidden />
      <span className="max-[720px]:sr-only">{t("howToUse")}</span>
    </>
  );

  if (video) {
    return (
      <>
        <SellerButton
          variant="outline"
          className={BUTTON}
          aria-haspopup="dialog"
          onClick={() => {
            setVideoLoaded(true);
            setVideoOpen(true);
          }}
        >
          {label}
        </SellerButton>
        {videoLoaded && (
          <TutorialVideoDialog
            video={video}
            open={videoOpen}
            onOpenChange={setVideoOpen}
            footer={
              guideHref && (
                <SellerButton asChild variant="outline">
                  <a href={guideHref} target="_blank" rel="noopener">
                    {t("openGuide")}
                  </a>
                </SellerButton>
              )
            }
          />
        )}
      </>
    );
  }
  if (!guideHref) return null;
  if (mateAvailable) {
    return (
      <SellerButton variant="outline" className={BUTTON} title={t("askMate")} onClick={() => openMate(true)}>
        {label}
      </SellerButton>
    );
  }
  return (
    <SellerButton asChild variant="outline" className={BUTTON}>
      <a href={guideHref} target="_blank" rel="noopener" title={t("openGuide")}>
        {label}
      </a>
    </SellerButton>
  );
}
