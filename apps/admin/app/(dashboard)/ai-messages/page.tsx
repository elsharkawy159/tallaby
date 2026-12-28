import { Suspense } from "react";
import Link from "next/link";
import { CircleAlert, MessageSquareText, ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { pageCount } from "@workspace/lib/admin";
import { cn } from "@workspace/ui/lib/utils";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { sellerHref } from "../_components/entity/entity-href.lib";
import {
  AdminPage,
  EmptyState,
  FilterBar,
  LoadError,
  PageSkeleton,
  Panel,
  Pill,
  StatCard,
  StatGrid,
  StatGridSkeleton,
  UrlTabs,
  dateTime,
  number,
  percent,
} from "@/components/admin-ui";
import { AI_FEATURE_LABELS, aiFeatureLabel } from "../ai-usage/ai-usage.lib";
import {
  AI_MESSAGES_PAGE_SIZE,
  AI_MESSAGE_FILTERS,
  AI_MESSAGE_FILTER_LABELS,
  AI_MESSAGE_STATS_DAYS,
  parseAiMessageParams,
  readableResponse,
  type AiMessageListParams,
} from "./ai-messages.lib";
import { getAiMessages, type AiMessageRow, type AiMessageStats } from "./ai-messages.server";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/ai-messages");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

type LinkFn = (next: { page?: number | null; filter?: string | null; feature?: string | null; q?: string | null }) => string;

/** Mate's questions have their own tab, so it is not a tool to pick here. */
const TOOL_OPTIONS = Object.entries(AI_FEATURE_LABELS)
  .filter(([value]) => value !== "mate")
  .map(([value, label]) => ({ value, label }));

/**
 * What sellers asked the AI and what it answered (ROADMAP.md F-187, 0225):
 * every tool, newest first, with the seller's Like or Dislike. Read-only; rows
 * older than 90 days are deleted by the dashboard cron `ai-messages-cleanup`.
 */
export default function AiMessagesPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/ai-messages").title}
      description="What sellers ask the AI tools and what they get back. Start with Disliked and Failed. Messages are kept for 90 days. Photos and PDFs are counted, not saved. Tallaby Mate has its own tab."
    >
      <Suspense fallback={<PageSkeleton />}>
        <AiMessagesContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** The tabs, the tool filter and the search (from the URL), and the list. */
async function AiMessagesContent({ searchParams }: PageProps) {
  const params = parseAiMessageParams(await searchParams);
  const link: LinkFn = (next) =>
    buildHref("/ai-messages", {
      filter: params.filter === "all" ? null : params.filter,
      feature: params.feature,
      q: params.q,
      page: null,
      ...next,
    });

  return (
    <>
      <UrlTabs
        baseHref="/ai-messages"
        param="filter"
        active={params.filter}
        keep={{ q: params.q, feature: params.feature }}
        tabs={AI_MESSAGE_FILTERS.map((key) => ({ key, label: AI_MESSAGE_FILTER_LABELS[key] }))}
      />
      <FilterBar
        search={{ param: "q", placeholder: "Search messages and answers" }}
        filters={[{ id: "feature", title: "Tool", type: "select", options: TOOL_OPTIONS }]}
      />
      <Suspense
        key={JSON.stringify(params)}
        fallback={
          <>
            <StatGridSkeleton />
            <PageSkeleton />
          </>
        }
      >
        <AiMessagesList params={params} link={link} />
      </Suspense>
    </>
  );
}

async function AiMessagesList({ params, link }: { params: AiMessageListParams; link: LinkFn }) {
  const result = await getAiMessages(params);
  if (result.status === "migration_missing") {
    return (
      <Panel>
        <EmptyState title="Not available yet." hint="Migration 0225 isn't applied on this database." />
      </Panel>
    );
  }
  if (result.status === "failed") return <LoadError message="AI messages could not be loaded." />;
  const narrowed = params.q !== null || params.feature !== null || params.filter !== "all";
  return (
    <>
      <AiMessageCounters stats={result.stats} link={link} />
      <h2 className="text-[15px] font-bold">
        {number(result.total)} {result.total === 1 ? "message" : "messages"}
        {params.q && (
          <span className="font-normal text-muted-foreground">
            {" "}
            matching “<bdi>{params.q}</bdi>”
          </span>
        )}
      </h2>
      {result.rows.length === 0 ? (
        <Panel>
          <EmptyState
            title={narrowed ? "No messages match." : "No messages yet."}
            action={
              narrowed && (
                <Button asChild size="sm" variant="outline">
                  <Link href={link({ filter: null, feature: null, q: null })}>Show all messages</Link>
                </Button>
              )
            }
          />
        </Panel>
      ) : (
        <ul className="space-y-3">
          {result.rows.map((row) => (
            <AiMessageItem key={row.id} row={row} />
          ))}
        </ul>
      )}
      <AdminPager page={params.page} pages={pageCount(result.total, AI_MESSAGES_PAGE_SIZE)} href={(page) => link({ page })} />
    </>
  );
}

/** Counters of the last 30 days; each opens its tab. */
function AiMessageCounters({ stats, link }: { stats: AiMessageStats; link: LinkFn }) {
  const rated = stats.liked + stats.disliked;
  return (
    <section aria-label={`Last ${AI_MESSAGE_STATS_DAYS} days`} className="space-y-2">
      <p className="text-xs text-muted-foreground">Last {AI_MESSAGE_STATS_DAYS} days</p>
      <StatGrid>
        <StatCard label="Messages" value={stats.total} icon={MessageSquareText} />
        <StatCard
          label="Liked"
          value={stats.liked}
          icon={ThumbsUp}
          hint={rated ? `${percent(stats.liked, rated)} of ${number(rated)} ratings` : "No ratings yet"}
          href={link({ filter: "liked" })}
        />
        <StatCard label="Disliked" value={stats.disliked} icon={ThumbsDown} href={link({ filter: "disliked" })} />
        <StatCard label="Failed" value={stats.failed} icon={CircleAlert} href={link({ filter: "failed" })} />
      </StatGrid>
    </section>
  );
}

const TEXT = "[overflow-wrap:anywhere] whitespace-pre-wrap";

function AiMessageItem({ row }: { row: AiMessageRow }) {
  const answer = row.response ? readableResponse(row.response) : null;
  const failed = row.status === "error";
  return (
    <li>
      <Panel className="gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className={cn("line-clamp-6 min-w-0 flex-1 basis-60 text-left text-base leading-snug font-medium", TEXT)} dir="auto">
            {row.request || <span className="font-normal text-muted-foreground">No text, only files</span>}
          </p>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {row.feedback === -1 && <Pill tone="danger">Disliked</Pill>}
            {row.feedback === 1 && <Pill tone="success">Liked</Pill>}
            {failed && <Pill tone="danger">Failed</Pill>}
          </div>
        </div>

        {failed && <p className="text-xs text-muted-foreground">No answer. Error: {row.errorCode ?? "unknown"}</p>}
        {answer && (
          <details className="group text-sm" open={row.feedback === -1}>
            <summary className="cursor-pointer text-xs font-medium text-primary-ink select-none hover:underline">
              <span className="group-open:hidden">Show the full message and answer</span>
              <span className="hidden group-open:inline">Hide answer</span>
            </summary>
            {row.request.length > 300 && (
              <p className={cn("mt-2 max-h-80 overflow-auto rounded-lg border p-3 leading-relaxed", TEXT)} dir="auto">
                {row.request}
              </p>
            )}
            <p
              className={cn("mt-2 max-h-[32rem] overflow-auto rounded-lg bg-muted/50 p-3 leading-relaxed", TEXT, answer.json && "font-mono text-xs")}
              dir={answer.json ? "ltr" : "auto"}
            >
              {answer.text}
            </p>
          </details>
        )}

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <Pill>{aiFeatureLabel(row.feature)}</Pill>
          <Link href={sellerHref(row.sellerId)} title={row.sellerName} dir="auto" className="max-w-56 truncate font-medium text-foreground hover:underline">
            {row.sellerName}
          </Link>
          {row.storeName && (
            <span dir="auto" title={row.storeName} className="max-w-56 truncate">
              {row.storeName}
            </span>
          )}
          <span>· {dateTime(row.createdAt)}</span>
          {row.model && <span>· {row.model}</span>}
          {row.mediaCount > 0 && (
            <span>
              · {number(row.mediaCount)} {row.mediaCount === 1 ? "file" : "files"}
            </span>
          )}
          {row.cached && <Pill>Cached</Pill>}
        </div>
      </Panel>
    </li>
  );
}
