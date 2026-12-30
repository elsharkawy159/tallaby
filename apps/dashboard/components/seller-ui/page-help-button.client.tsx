"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { BookOpen, ChevronDown, CirclePlay } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { docsUrl } from "@workspace/lib/docs/docs-links";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu";
import { usePathname } from "@/i18n/navigation";
import { pageDocsPath } from "@/lib/docs/page-help.lib";
import type { TutorialVideoId } from "@/lib/tutorials/tutorial-videos";
import { SellerButton } from "./buttons";

// Loaded on the first click: most visits never open a video.
const TutorialVideoDialog = dynamic(() => import("@/components/tutorials/tutorial-video-dialog.client").then((m) => m.TutorialVideoDialog), {
  ssr: false,
});

const ITEM = "min-h-10 cursor-pointer gap-2.5 text-(length:--s-fs-md) font-semibold";

/**
 * The page header's "How to use" (owner, 2026-12-30, F-191; docs/dashboard-ux-map.md §6 #24, F-145g):
 * a menu with the page's written guide (docs.tallaby.com, a new tab) and its tutorial video, each only
 * when the page has one. Nothing on a page with neither. A client island: the header around it stays
 * static. Render it under <Suspense> (usePathname suspends on a dynamic route while prerendering).
 */
export function PageHelpButton({ video }: { video?: TutorialVideoId }) {
  const t = useTranslations("pageHelp");
  const locale = useLocale();
  const docsPath = pageDocsPath(usePathname());
  const [videoOpen, setVideoOpen] = useState(false);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const guideHref = docsPath ? docsUrl(docsPath, locale) : null;
  if (!video && !guideHref) return null;

  return (
    <>
      <DropdownMenu dir={locale.startsWith("ar") ? "rtl" : "ltr"} modal={false}>
        <DropdownMenuTrigger asChild>
          {/* 40px round with only the icon on phones. */}
          <SellerButton variant="outline" className="print:hidden max-[720px]:size-10 max-[720px]:px-0">
            <CirclePlay aria-hidden />
            <span className="max-[720px]:sr-only">{t("howToUse")}</span>
            <ChevronDown aria-hidden className="max-[720px]:hidden" />
          </SellerButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-52">
          {guideHref && (
            <DropdownMenuItem asChild className={ITEM}>
              <a href={guideHref} target="_blank" rel="noopener">
                <BookOpen aria-hidden />
                {t("openGuide")}
              </a>
            </DropdownMenuItem>
          )}
          {video && (
            <DropdownMenuItem
              className={ITEM}
              onSelect={() => {
                setVideoLoaded(true);
                setVideoOpen(true);
              }}
            >
              <CirclePlay aria-hidden />
              {t("watchVideo")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {video && videoLoaded && <TutorialVideoDialog video={video} open={videoOpen} onOpenChange={setVideoOpen} />}
    </>
  );
}
