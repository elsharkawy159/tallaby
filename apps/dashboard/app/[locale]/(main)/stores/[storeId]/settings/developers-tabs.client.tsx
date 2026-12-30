"use client";

import { Bot, KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { TabsContent } from "@workspace/ui/components/tabs";
import { SectionTabs } from "@/components/seller-ui/section-tabs.client";

type DevelopersTab = "connectAi" | "apiKeys";

/** Store settings › Developers (owner, 2026-12-30): Connect AI, and API keys & webhooks. Each tab is its own page, so only one loads. */
export function DevelopersTabs({ storeId, tab, children }: { storeId: string; tab: DevelopersTab; children: React.ReactNode }) {
  const t = useTranslations("storeSettingsMenu");
  const base = `/stores/${storeId}/settings`;
  return (
    <SectionTabs
      label={t("developers")}
      value={tab}
      tabs={[
        { value: "connectAi", label: t("connectAi"), icon: Bot, href: `${base}/connect-ai` },
        { value: "apiKeys", label: t("apiKeys"), icon: KeyRound, href: `${base}/api-keys` },
      ]}
    >
      <TabsContent value={tab} className="flex min-w-0 flex-col gap-4">
        {children}
      </TabsContent>
    </SectionTabs>
  );
}
