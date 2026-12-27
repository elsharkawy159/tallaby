"use client";

import { catchError, type ErrorInfo } from "next/error";
import { RotateCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { SellerButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "@/stores/sidebar.store";

/*
 * One boundary per piece of the dashboard frame (app/[locale]/(main)/layout.tsx).
 * (main)/error.tsx covers the pages only: without these, one failed read of the
 * sidebar or the help chat replaced the whole dashboard with an error page.
 * Redirects and not-found pass through, and Next logs the error on the server.
 */

function Retry({ iconOnly = false, onClick }: { iconOnly?: boolean; onClick: () => void }) {
  const t = useTranslations("errorPages");
  return (
    <SellerButton type="button" variant="outline" size="sm" aria-label={iconOnly ? t("retry") : undefined} onClick={onClick}>
      <RotateCw aria-hidden />
      {!iconOnly && t("retry")}
    </SellerButton>
  );
}

/** A piece the seller can do without (the help chat, pop-ups, the phone's bottom bar): left out until the next page. */
export const OptionalPieceBoundary = catchError(function OptionalPieceFailed() {
  return null;
});

/** The desktop sidebar's box (SidebarSkeleton), so the page beside it never moves, with a button that loads the menu again. */
export const SidebarBoundary = catchError(function SidebarFailed(_props: object, { retry }: ErrorInfo) {
  const isCollapsed = useSidebarStore((state) => state.isCollapsed);
  return (
    <div
      data-dark-frame
      className={cn(
        "fixed inset-y-0 start-0 z-40 hidden items-center justify-center bg-(--s-frame) min-[1021px]:flex",
        isCollapsed ? "w-[76px]" : "w-(--s-w-sidebar)",
      )}
    >
      <Retry iconOnly={isCollapsed} onClick={() => retry()} />
    </div>
  );
});

/** The top bar's box (HeaderSkeleton), with a button that loads it again: on a phone it holds the menu. */
export const HeaderBoundary = catchError(function HeaderFailed(_props: object, { retry }: ErrorInfo) {
  return (
    <div className="z-30 flex h-[68px] items-center px-(--s-pad-page) max-[1020px]:px-4 max-[600px]:h-[60px] max-[600px]:px-2.5 min-[1021px]:h-(--s-h-topbar) print:hidden">
      <Retry onClick={() => retry()} />
    </div>
  );
});
