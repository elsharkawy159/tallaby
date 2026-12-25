import { Suspense } from "react";
import Link from "next/link";
import { FileQuestion, MessageSquareText, ThumbsDown, ThumbsUp, Wallet, type LucideIcon } from "lucide-react";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { cn } from "@workspace/ui/lib/utils";
import { pageCount } from "@workspace/lib/admin";
import { docsUrl } from "@workspace/lib/docs/docs-links";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { UrlTabs } from "@/components/admin-ui";
import {
  MATE_INTENT_LABELS,
  MATE_QUESTION_FILTER_LABELS,
  MATE_QUESTION_FILTERS,
  MATE_QUESTION_SEARCH_MAX,
  MATE_QUESTIONS_PAGE_SIZE,
  MATE_STATS_DAYS,
  formatAskedAt,
  parseMateQuestionParams,
  toDocsPath,
  type MateQuestionListParams,
} from "./mate-questions.lib";
import { getMateQuestions, type MateQuestionRow, type MateQuestionStats } from "./mate-questions.server";
import { pageMetadata } from "../_components/layout/sidebar.config";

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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Mate questions</h1>
        <p className="text-sm text-muted-foreground">
          What sellers ask Tallaby Mate. Start with <strong>Not helpful</strong> and <strong>No docs found</strong>:
          each one is a docs page to fix or write. Questions are kept for 90 days.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <MateQuestionsContent searchParams={searchParams} />
      </Suspense>
    </div>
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
      <form action="/mate-questions" className="flex flex-wrap gap-2">
        {params.filter !== "all" && <input type="hidden" name="filter" value={params.filter} />}
        <Input
          name="q"
          type="search"
          defaultValue={params.q ?? ""}
          maxLength={MATE_QUESTION_SEARCH_MAX}
          placeholder="Search the question text"
          className="h-8 w-full sm:w-80"
        />
        <Button type="submit" size="sm" variant="outline">
          Search
        </Button>
        {params.q && (
          <Button asChild size="sm" variant="ghost">
            <Link href={link({ q: null })}>Clear</Link>
          </Button>
        )}
      </form>
      <Suspense key={JSON.stringify(params)} fallback={<Skeleton className="h-64 w-full" />}>
        <MateQuestionsList params={params} link={link} />
      </Suspense>
    </>
  );
}

async function MateQuestionsList({ params, link }: { params: MateQuestionListParams; link: LinkFn }) {
  const result = await getMateQuestions(params);
  if (result.status === "migration_missing") {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Not available yet: migration 0204 isn&apos;t applied on this database.
        </CardContent>
      </Card>
    );
  }
  if (result.status === "failed") {
    return <p className="py-10 text-center text-sm text-destructive">Mate questions could not be loaded. Try again.</p>;
  }
  const hint = FILTER_HINTS[params.filter];
  const narrowed = params.q !== null || params.filter !== "all";
  return (
    <div className="space-y-4">
      <MateStats stats={result.stats} active={params.filter} link={link} />
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium">
          {result.total.toLocaleString()} {result.total === 1 ? "question" : "questions"}
          {params.q && (
            <span className="font-normal text-muted-foreground" dir="auto">
              {" "}
              matching “{params.q}”
            </span>
          )}
        </p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      {result.rows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center text-sm text-muted-foreground">
            <MessageSquareText className="size-8 opacity-40" aria-hidden />
            <p>{narrowed ? "No questions match." : "No questions yet."}</p>
            {narrowed && (
              <Button asChild size="sm" variant="outline">
                <Link href={link({ filter: null, q: null })}>Show all questions</Link>
              </Button>
            )}
          </CardContent>
        </Card>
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
    </div>
  );
}

interface StatItem {
  label: string;
  value: number;
  note?: string;
  icon: LucideIcon;
  /** The tab this counter opens; none = plain counter. */
  filter?: string;
  tone?: "bad" | "good";
}

/** Counters of the last 30 days. The two that need action open their tab. */
function MateStats({ stats, active, link }: { stats: MateQuestionStats; active: string; link: LinkFn }) {
  const rated = stats.helpful + stats.notHelpful;
  const items: StatItem[] = [
    { label: "Questions", value: stats.total, icon: MessageSquareText },
    {
      label: "Not helpful",
      value: stats.notHelpful,
      note: rated ? `${Math.round((stats.helpful / rated) * 100)}% of ${rated} ratings were 👍` : "No ratings yet",
      icon: ThumbsDown,
      filter: "not_helpful",
      tone: stats.notHelpful ? "bad" : undefined,
    },
    {
      label: "No docs found",
      value: stats.noDocs,
      note: "Pages to write",
      icon: FileQuestion,
      filter: "no_docs",
      tone: stats.noDocs ? "bad" : undefined,
    },
    { label: "Helpful", value: stats.helpful, icon: ThumbsUp, tone: stats.helpful ? "good" : undefined },
    { label: "AI answers", value: stats.charged, note: `${stats.cached.toLocaleString()} from cache`, icon: Wallet },
  ];
  return (
    <section aria-label={`Last ${MATE_STATS_DAYS} days`} className="space-y-2">
      <p className="text-xs text-muted-foreground">Last {MATE_STATS_DAYS} days</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.filter !== undefined && active === item.filter;
          const card = (
            <Card className={cn("h-full", item.filter && "transition-colors hover:border-primary/50", isActive && "border-primary")}>
              <CardContent className="space-y-1 py-3">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Icon
                    className={cn("size-3.5", item.tone === "bad" && "text-destructive", item.tone === "good" && "text-emerald-600")}
                    aria-hidden
                  />
                  {item.label}
                </p>
                <p className="text-2xl font-semibold tabular-nums">{item.value.toLocaleString()}</p>
                {item.note && <p className="truncate text-xs text-muted-foreground">{item.note}</p>}
              </CardContent>
            </Card>
          );
          return item.filter ? (
            <Link key={item.label} href={link({ filter: item.filter })} aria-current={isActive ? "page" : undefined}>
              {card}
            </Link>
          ) : (
            <div key={item.label}>{card}</div>
          );
        })}
      </div>
    </section>
  );
}

function MateQuestionItem({ row }: { row: MateQuestionRow }) {
  const docs = row.docPaths.map((path) => ({ path, safe: toDocsPath(path) }));
  const noDocs = row.intent === "help" && docs.length === 0;
  const bad = row.feedback === -1;
  return (
    <li>
      <Card
        className={cn(
          "border-s-4 py-0",
          bad
            ? "border-s-destructive"
            : noDocs
              ? "border-s-amber-500"
              : row.feedback === 1
                ? "border-s-emerald-500"
                : "border-s-transparent",
        )}
      >
        <CardContent className="space-y-3 py-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="min-w-0 flex-1 whitespace-pre-wrap text-base font-medium leading-snug" dir="auto">
              {row.question}
            </p>
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              {bad && (
                <Badge variant="destructive" className="gap-1">
                  <ThumbsDown className="size-3" aria-hidden /> Not helpful
                </Badge>
              )}
              {row.feedback === 1 && (
                <Badge variant="outline" className="gap-1 text-emerald-700">
                  <ThumbsUp className="size-3" aria-hidden /> Helpful
                </Badge>
              )}
              {noDocs && (
                <Badge variant="outline" className="border-amber-500 text-amber-700">
                  No docs found
                </Badge>
              )}
            </div>
          </div>

          {row.answer && (
            <details className="group text-sm" open={bad}>
              <summary className="cursor-pointer select-none text-xs font-medium text-primary hover:underline">
                <span className="group-open:hidden">Show Mate&apos;s answer</span>
                <span className="hidden group-open:inline">Hide answer</span>
              </summary>
              <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted/50 p-3 leading-relaxed" dir="auto">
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
                    className="rounded-full border px-2 py-0.5 text-primary hover:bg-muted"
                  >
                    {path}
                  </a>
                ) : (
                  <span key={path} className="rounded-full border px-2 py-0.5 text-muted-foreground">
                    {path}
                  </span>
                ),
              )}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <Link href={`/sellers/${row.sellerId}`} className="font-medium text-foreground hover:underline">
              {row.sellerName}
            </Link>
            {row.storeName && <span dir="auto">· {row.storeName}</span>}
            <span>· {formatAskedAt(row.createdAt)}</span>
            <span>· {row.locale.toUpperCase()}</span>
            {row.pagePath && (
              <code className="max-w-56 truncate rounded bg-muted px-1" title={`Asked on ${row.pagePath}`}>
                {row.pagePath}
              </code>
            )}
            <Badge variant="outline">{MATE_INTENT_LABELS[row.intent] ?? row.intent}</Badge>
            {row.charged && <Badge variant="secondary">AI</Badge>}
            {row.cached && <Badge variant="secondary">Cached</Badge>}
          </div>
        </CardContent>
      </Card>
    </li>
  );
}
