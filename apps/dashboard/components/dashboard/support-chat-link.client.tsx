"use client";

import { useTranslations } from "next-intl";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { cn } from "@/lib/utils";
import { getSupportWhatsAppUrl } from "@/lib/constants";
import { useSiteData } from "@/providers/site-data";

interface SupportChatLinkProps {
  isCollapsed?: boolean;
  className?: string;
}

/**
 * WhatsApp chat URL for Tallaby support, pre-filled with the seller's store
 * name and link so the support team knows who is asking.
 */
export const useSupportWhatsAppUrl = () => {
  const t = useTranslations("nav");
  const { seller, storeLink } = useSiteData();
  const storeName = seller.data?.businessName;

  const message = [
    storeName
      ? t("supportMessage", { store: storeName })
      : t("supportMessageNoStore"),
    storeLink ? t("supportMessageStoreLink", { url: storeLink }) : null,
    "",
    t("supportMessageQuestion"),
  ]
    .filter((line) => line !== null)
    .join("\n");

  return getSupportWhatsAppUrl(message);
};

export const SupportChatLink = ({ isCollapsed, className }: SupportChatLinkProps) => {
  const t = useTranslations("nav");
  const href = useSupportWhatsAppUrl();

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={isCollapsed ? t("chatWithSupport") : t("chatWithSupportHint")}
      aria-label={t("chatWithSupport")}
      className={cn(
        "flex h-(--s-h-control) items-center justify-center rounded-xl bg-[#1fa855] text-sm font-medium text-white transition-colors hover:bg-[#1a9149] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1fa855] focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar",
        isCollapsed ? "px-2" : "gap-2 px-4",
        className
      )}
    >
      <WhatsAppIcon fill="currentColor" className="h-5 w-5 shrink-0" />
      {!isCollapsed && <span className="truncate">{t("chatWithSupport")}</span>}
    </a>
  );
};
