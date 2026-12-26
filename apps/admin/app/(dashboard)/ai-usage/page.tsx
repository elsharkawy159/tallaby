import { Suspense } from "react";
import {
  AdminPage,
  LastChange,
  LoadError,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  StatGridSkeleton,
  UrlTabs,
  dateTime,
  pickTab,
} from "@/components/admin-ui";
import { getBillingState } from "@workspace/lib/billing/server";
import { AiChoicePicker } from "./ai-choice.client";
import { getAiChoiceState } from "./ai-choice.data";
import { AiCostEstimateNote, AiFeaturesCard, AiMarginsCard, AiSellersCard, AiUsageKpis } from "./ai-usage.chunks";
import { AI_USAGE_RANGES, AI_USAGE_RANGE_LABELS, type AiUsageRange } from "./ai-usage.lib";
import { getAiMargins, getAiUsageOverview } from "./ai-usage.server";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/ai-usage");
export const instant = true;

interface AiUsagePageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const skeleton = (
  <>
    <StatGridSkeleton cards={8} />
    <PageSkeleton />
  </>
);

/** Seller AI usage: calls, tokens and cost from ai_usage_logs (0110), plus AI-made products (0112). */
export default function AiUsagePage({ searchParams }: AiUsagePageProps) {
  return (
    <AdminPage
      title={menuPage("/ai-usage").title}
      description="Every AI call sellers make in the dashboard, with tokens and cost. Blocked calls hit the daily cap and cost nothing."
    >
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <AiChoicePanel />
      </Suspense>
      <Suspense fallback={skeleton}>
        <AiUsageContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** The switch between Gemini and Claude, and who really answered last. */
async function AiChoicePanel() {
  const state = await getAiChoiceState();
  if (!state) return <LoadError message="The AI in use could not be loaded." />;
  const { choice, canChange, lastChange, lastAnswer, onBackup } = state;
  return (
    <Panel>
      <PanelHeader
        title="AI in use"
        description="The AI behind every seller's AI tools. If it fails, the other one answers. The store assistant uses Haiku when Sonnet is picked, to keep its cost down."
      />
      <PanelBody className="gap-3">
        <AiChoicePicker current={choice} canChange={canChange} />
        {onBackup && (
          <p role="status" className="rounded-xl bg-accent-soft px-3.5 py-2.5 text-[13px] text-accent-ink">
            {choice === "gemini"
              ? "Claude, the backup, gave the last answer. Gemini may be down or out of quota."
              : "Gemini, the backup, gave the last answer. Check that ANTHROPIC_API_KEY is set on the dashboard server and that Claude has credit."}
          </p>
        )}
        <div className="space-y-1">
          {lastAnswer && (
            <p className="text-xs text-muted-foreground">
              Last answer: <span className="font-mono">{lastAnswer.model}</span>, {dateTime(lastAnswer.at)}.
            </p>
          )}
          <LastChange change={lastChange} />
        </div>
      </PanelBody>
    </Panel>
  );
}

/** The range tabs and the data: both read `?range=`. */
async function AiUsageContent({ searchParams }: AiUsagePageProps) {
  const range = pickTab((await searchParams).range, AI_USAGE_RANGES);
  return (
    <>
      <UrlTabs
        baseHref="/ai-usage"
        param="range"
        active={range}
        tabs={AI_USAGE_RANGES.map((key) => ({ key, label: AI_USAGE_RANGE_LABELS[key] }))}
      />
      <Suspense key={range} fallback={skeleton}>
        <AiUsageData range={range} />
      </Suspense>
    </>
  );
}

async function AiUsageData({ range }: { range: AiUsageRange }) {
  const overview = await getAiUsageOverview(range);
  if (!overview) return <LoadError message="AI usage could not be loaded." />;
  // With no rate the costs show USD only, so a failed read never hides the page.
  const marketRate = await getBillingState().then((state) => state.marketRate, () => null);
  return (
    <>
      <AiCostEstimateNote marketRate={marketRate} />
      <AiUsageKpis totals={overview.totals} products={overview.products} marketRate={marketRate} />
      <AiSellersCard sellers={overview.sellers} marketRate={marketRate} />
      <AiFeaturesCard features={overview.features} marketRate={marketRate} />
      <Suspense fallback={<PageSkeleton />}>
        <AiMarginsSection range={range} />
      </Suspense>
    </>
  );
}

async function AiMarginsSection({ range }: { range: AiUsageRange }) {
  const margins = await getAiMargins(range);
  if (!margins) return <LoadError message="Points and margin could not be loaded." />;
  return <AiMarginsCard rows={margins} />;
}
