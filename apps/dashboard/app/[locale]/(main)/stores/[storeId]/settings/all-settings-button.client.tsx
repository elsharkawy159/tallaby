"use client";

import { Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import { SellerButton } from "@/components/seller-ui";
import { useSidebarStore } from "@/stores/sidebar.store";

/** Up to 1020px, where the sidebar is a drawer: opens it, on its Store settings panel (F-191). */
export function AllSettingsButton() {
  const t = useTranslations("storeSettingsMenu");
  const setMobileOpen = useSidebarStore((state) => state.setMobileOpen);
  return (
    <SellerButton variant="outline" className="min-[1021px]:hidden" onClick={() => setMobileOpen(true)}>
      <Settings aria-hidden />
      {t("all")}
    </SellerButton>
  );
}
