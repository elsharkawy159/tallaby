import { Suspense } from "react";
import Link from "next/link";
import { FileQuestion, MessageSquareText, ThumbsDown, ThumbsUp, Wallet } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { pageCount } from "@workspace/lib/admin";
import { docsUrl } from "@workspace/lib/docs/docs-links";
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
import {
  MATE_INTENT_LABELS,
  MATE_QUESTION_FILTER_LABELS,
  MATE_QUESTION_FILTERS,
  MATE_QUESTIONS_PAGE_SIZE,
  MATE_STATS_DAYS,
  parseMateQuestionParams,
  toDocsPath,
  type MateQuestionListParams,
} from "./mate-questions.lib";
import { getMateQuestions, type MateQuestionRow, type MateQuestionStats } from "./mate-questions.server";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/mate-questions");
export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

type LinkFn = (next: { page?: number | null; filter?: string | null; q?: string | null }) => string;

/** What to do with each tab, shown above the list. */
const FILTER_HINTS: Record<string, string> = {
  not_helpful: "Sellers marked these answers 👎. Read the answer, then fix or write the docs page.",
  no_docs: "Mate found no docs page for these. Each one is a page worth writing.",
  off_topic: "Not about Tallaby. Nothing to do unless Mate got one wrong.",
  health: "Questions about the seller's own store health.",
};

/**
 * Questions sellers asked Tallaby Mate (ROADMAP.md F-135e, 0204): newest
 * first, with the 👎 answers and the questions no docs page answered, so the
 * team knows which docs pages to write or fix. Read-only; rows older than 90
 * days are deleted by the dashboard cron `mate-questions-cleanup`.
 */
export default function MateQuestionsPage({ searchParams }: PageProps) {
  return (
    <AdminPage
      title={menuPage("/mate-questions").title}
      description="What sellers ask Tallaby Mate. Start with Not helpful and No docs found: each one is a docs page to fix or write. Questions are kept for 90 days."
    >
      <Suspense fallback={<PageSkeleton />}>
        <MateQuestionsContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

/** The filter tabs and search (from the URL) and the list. */
async function MateQuestionsContent({ searchParams }: PageProps) {
  const params = parseMateQuestionParams(await searchParams);
  const link: LinkFn = (next) =>
    buildHref("/mate-questions", {
      filter: params.filter === "all" ? null : params.filter,
      q: params.q,
      page: null,
      ...next,
    });

  return (
    <>
      <UrlTabs
        baseHref="/mate-questions"
        param="filter"
        active={params.filter}
        keep={{ q: params.q }}
        tabs={MATE_QUESTION_FILTERS.map((key) => ({ key, label: MATE_QUESTION_FILTER_LABELS[key] }))}
      />
      <FilterBar search={{ param: "q", placeholder: "Search the question text" }} />
      <Suspense
        key={JSON.stringify(params)}
        fallback={
          <>
            <StatGridSkeleton />
            <PageSkeleton />
          </>
        }
      >
        <MateQuestionsList params={params} link={link} />
      </Suspense>
    </>
  );
}

async function MateQuestionsList({ params, link }: { params: MateQuestionListParams; link: LinkFn }) {
  const result = await getMateQuestions(params);
  if (result.status === "migration_missing") {
    return (
      <Panel>
        <EmptyState title="Not available yet." hint="Migration 0204 isn't applied on this database." />
      </Panel>
    );
  }
  if (result.status === "failed") return <LoadError message="Mate questions could not be loaded." />;
  const hint = FILTER_HINTS[params.filter];
  const narrowed = params.q !== null || params.filter !== "all";
  return (
    <>
      <MateStats stats={result.stats} link={link} />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-bold">
          {number(result.total)} {result.total === 1 ? "question" : "questions"}
          {params.q && (
            <span className="font-normal text-muted-foreground">
              {" "}
              matching “<bdi>{params.q}</bdi>”
            </span>
          )}
        </h2>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {result.rows.length === 0 ? (
        <Panel>
          <EmptyState
            title={narrowed ? "No questions match." : "No questions yet."}
            action={
              narrowed && (
                <Button asChild size="sm" variant="outline">
                  <Link href={link({ filter: null, q: null })}>Show all questions</Link>
                </Button>
              )
            }
          />
        </Panel>
      ) : (
        <ul className="space-y-3">
          {result.rows.map((row) => (
            <MateQuestionItem key={row.id} row={row} />
          ))}
        </ul>
      )}
      <AdminPager
        page={params.page}
        pages={pageCount(result.total, MATE_QUESTIONS_PAGE_SIZE)}
        href={(page) => link({ page })}
      />
    </>
  );
}

/** Counters of the last 30 days. The two that need action open their tab. */
function MateStats({ stats, link }: { stats: MateQuestionStats; link: LinkFn }) {
  const rated = stats.helpful + stats.notHelpful;
  return (
    <section aria-label={`Last ${MATE_STATS_DAYS} days`} className="space-y-2">
      <p className="text-xs text-muted-foreground">Last {MATE_STATS_DAYS} days</p>
      <StatGrid className="sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-5">
        <StatCard label="Questions" value={stats.total} icon={MessageSquareText} />
        <StatCard
          label="Not helpful"
          value={stats.notHelpful}
          icon={ThumbsDown}
          hint={rated ? `${percent(stats.helpful, rated)} of ${number(rated)} ratings were 👍` : "No ratings yet"}
          href={link({ filter: "not_helpful" })}
        />
        <StatCard label="No docs found" value={stats.noDocs} icon={FileQuestion} hint="Pages to write" href={link({ filter: "no_docs" })} />
        <StatCard label="Helpful" value={stats.helpful} icon={ThumbsUp} />
        <StatCard label="AI answers" value={stats.charged} icon={Wallet} hint={`${number(stats.cached)} from cache`} />
      </StatGrid>
    </section>
  );
}

function MateQuestionItem({ row }: { row: MateQuestionRow }) {
  const docs = row.docPaths.map((path) => ({ path, safe: toDocsPath(path) }));
  const noDocs = row.intent === "help" && docs.length === 0;
  const bad = row.feedback === -1;
  return (
    <li>
      <Panel className="gap-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="min-w-0 flex-1 basis-60 text-left text-base leading-snug font-medium [overflow-wrap:anywhere] whitespace-pre-wrap" dir="auto">
            {row.question}
          </p>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            {bad && <Pill tone="danger">Not helpful</Pill>}
            {row.feedback === 1 && <Pill tone="success">Helpful</Pill>}
            {noDocs && <Pill tone="warning">No docs found</Pill>}
          </div>
        </div>

        {row.answer && (
          <details className="group text-sm" open={bad}>
            <summary className="cursor-pointer text-xs font-medium text-primary-ink select-none hover:underline">
              <span className="group-open:hidden">Show Mate&apos;s answer</span>
              <span className="hidden group-open:inline">Hide answer</span>
            </summary>
            <p className="mt-2 rounded-lg bg-muted/50 p-3 leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap" dir="auto">
              {row.answer}
            </p>
          </details>
        )}

        {docs.length > 0 && (
          <p className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">Docs used:</span>
            {docs.map(({ path, safe }) =>
              safe ? (
                <a
                  key={path}
                  href={docsUrl(safe, row.locale)}
                  target="_blank"
                  rel="noreferrer"
                  className="max-w-full rounded-full border px-2 py-0.5 [overflow-wrap:anywhere] text-primary-ink hover:bg-muted"
                >
                  {path}
                </a>
              ) : (
                <span key={path} className="max-w-full rounded-full border px-2 py-0.5 [overflow-wrap:anywhere] text-muted-foreground">
                  {path}
                </span>
              ),
            )}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <Link href={sellerHref(row.sellerId)} title={row.sellerName} dir="auto" className="max-w-56 truncate font-medium text-foreground hover:underline">
            {row.sellerName}
          </Link>
          {row.storeName && (
            <span dir="auto" title={row.storeName} className="max-w-56 truncate">
              {row.storeName}
            </span>
          )}
          <span>· {dateTime(row.createdAt)}</span>
          <span>· {row.locale.toUpperCase()}</span>
          {row.pagePath && (
            <code className="max-w-56 truncate rounded bg-muted px-1" title={`Asked on ${row.pagePath}`}>
              {row.pagePath}
            </code>
          )}
          <Pill>{MATE_INTENT_LABELS[row.intent] ?? row.intent}</Pill>
          {row.charged && <Pill>AI</Pill>}
          {row.cached && <Pill>Cached</Pill>}
        </div>
      </Panel>
    </li>
  );
}
