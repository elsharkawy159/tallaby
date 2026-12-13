"use client";

import { CircleHelp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { docsUrl } from "@workspace/lib/docs/docs-links";
import { usePathname } from "@/i18n/navigation";
import { pageDocsPath } from "@/lib/docs/page-help.lib";
import { cn } from "@/lib/utils";
import { useMateStore } from "@/stores/mate.store";
import { IconButton } from "./buttons";

/**
 * The page header's "?" (docs/dashboard-ux-map.md §6 #24, ROADMAP.md F-145g):
 * opens Tallaby Mate while it is on (the panel reads this page's route for its
 * ready questions and shows this page's guide), else this page's docs page in
 * a new tab. Nothing on a page without a DOCS_LINKS entry. A client island:
 * the header around it stays static. Render it under <Suspense> (usePathname
 * suspends on a dynamic route while prerendering).
 */
export function PageHelpButton({ className }: { className?: string }) {
  const t = useTranslations("pageHelp");
  const locale = useLocale();
  const pathname = usePathname();
  const mateAvailable = useMateStore((state) => state.available);
  const openMate = useMateStore((state) => state.setOpen);
  const docsPath = pageDocsPath(pathname);
  if (!docsPath) return null;

  const classes = cn("size-8 rounded-full max-[600px]:size-9 print:hidden", className);
  if (mateAvailable) {
    return (
      <IconButton type="button" onClick={() => openMate(true)} aria-label={t("askMate")} title={t("askMate")} className={classes}>
        <CircleHelp aria-hidden />
      </IconButton>
    );
  }
  return (
    <IconButton asChild className={classes}>
      <a href={docsUrl(docsPath, locale)} target="_blank" rel="noopener" aria-label={t("openGuide")} title={t("openGuide")}>
        <CircleHelp aria-hidden />
      </a>
    </IconButton>
  );
}
