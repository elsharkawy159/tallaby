import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FormCardSkeleton } from "@/app/[locale]/(main)/_components/page.skeletons";
import { loadStorePage } from "@/lib/stores/store-page.server";
import { DEFAULT_MCP_RESOURCE } from "@workspace/lib/agents";
import { AiAssistantsApp } from "../../apps/_settings/ai-assistants/ai-assistants.client";
import { ConnectedAssistantsSection } from "../../apps/_settings/ai-assistants/connections.data";
import { ApiKeysPlanBadge } from "../api-keys-plan-badge";
import { DevelopersTabs } from "../developers-tabs.client";
import { SettingsHeader } from "../settings-header";

export const instant = true;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("storeSettingsMenu");
  return { title: t("connectAi") };
}

/** Store settings › Developers › Connect AI (F-29, was an app until F-192): Claude, ChatGPT, Cursor and others over MCP. Owner only. */
export default function ConnectAiPage({ params }: { params: Promise<{ storeId: string }> }) {
  return (
    <>
      <SettingsHeader page="developers" />
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <ConnectAiTab params={params} />
      </Suspense>
    </>
  );
}

async function ConnectAiTab({ params }: { params: Promise<{ storeId: string }> }) {
  const { storeId } = await params;
  return (
    <DevelopersTabs storeId={storeId} tab="connectAi" apiKeysBadge={<ApiKeysPlanBadge storeId={storeId} />}>
      <Suspense fallback={<FormCardSkeleton rows={3} />}>
        <ConnectAiContent storeId={storeId} />
      </Suspense>
    </DevelopersTabs>
  );
}

async function ConnectAiContent({ storeId }: { storeId: string }) {
  const store = await loadStorePage(storeId);
  // The list is the account's: what is connected to every store, and its last actions.
  return (
    <>
      <AiAssistantsApp mcpUrl={process.env.MCP_SERVER_URL || DEFAULT_MCP_RESOURCE} live={process.env.MCP_CONNECT_ENABLED !== "false"} />
      <ConnectedAssistantsSection sellerId={store.sellerId} />
    </>
  );
}
