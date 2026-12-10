import { Suspense } from "react";
import Link from "next/link";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Input } from "@workspace/ui/components/input";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { pageCount } from "@workspace/lib/admin";
import { docsUrl } from "@workspace/lib/docs/docs-links";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { UrlTabs } from "../_components/url-tabs";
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

export const instant = true;

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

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
          What sellers ask Tallaby Mate in the dashboard. Use the 👎 answers and the questions with no docs page to
          decide which docs pages to write or fix. Questions are kept for 90 days.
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
  const link = (next: Partial<Record<"filter" | "q" | "page", string | number | null>>) =>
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
          defaultValue={params.q ?? ""}
          maxLength={MATE_QUESTION_SEARCH_MAX}
          placeholder="Search the question text"
          className="h-8 w-72"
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

async function MateQuestionsList({
  params,
  link,
}: {
  params: MateQuestionListParams;
  link: (next: { page: number }) => string;
}) {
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
  return (
    <div className="space-y-6">
      <MateStats stats={result.stats} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {result.total.toLocaleString()} {result.total === 1 ? "question" : "questions"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {result.rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No questions here.</p>
          ) : (
            <ul className="divide-y">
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
        </CardContent>
      </Card>
    </div>
  );
}

function MateStats({ stats }: { stats: MateQuestionStats }) {
  const items: [string, number][] = [
    ["Questions", stats.total],
    ["AI answers (charged)", stats.charged],
    ["Cached", stats.cached],
    ["👍", stats.helpful],
    ["👎", stats.notHelpful],
    ["No docs found", stats.noDocs],
  ];
  return (
    <section aria-label={`Last ${MATE_STATS_DAYS} days`} className="space-y-2">
      <p className="text-xs text-muted-foreground">Last {MATE_STATS_DAYS} days</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map(([label, value]) => (
          <Card key={label}>
            <CardContent className="py-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-xl font-semibold tabular-nums">{value.toLocaleString()}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

function MateQuestionItem({ row }: { row: MateQuestionRow }) {
  const docs = row.docPaths.map((path) => ({ path, safe: toDocsPath(path) }));
  return (
    <li className="space-y-2 py-4">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span>{formatAskedAt(row.createdAt)}</span>
        <span>·</span>
        <Link href={`/sellers/${row.sellerId}`} className="font-medium text-foreground hover:underline">
          {row.sellerName}
        </Link>
        {row.storeName && <span dir="auto">· {row.storeName}</span>}
        <span>· {row.locale.toUpperCase()}</span>
        {row.pagePath && (
          <code className="max-w-64 truncate rounded bg-muted px-1" title={row.pagePath}>
            {row.pagePath}
          </code>
        )}
        <Badge variant="outline">{MATE_INTENT_LABELS[row.intent] ?? row.intent}</Badge>
        {row.charged && <Badge variant="secondary">Charged</Badge>}
        {row.cached && <Badge variant="secondary">Cached</Badge>}
        {row.feedback === 1 && <span aria-label="Helpful">👍</span>}
        {row.feedback === -1 && <span aria-label="Not helpful">👎</span>}
      </div>
      <p className="whitespace-pre-wrap text-sm font-medium" dir="auto">
        {row.question}
      </p>
      {row.answer && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">Answer</summary>
          <p className="mt-1 whitespace-pre-wrap rounded bg-muted/50 p-2" dir="auto">
            {row.answer}
          </p>
        </details>
      )}
      {docs.length > 0 ? (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {docs.map(({ path, safe }) =>
            safe ? (
              <a
                key={path}
                href={docsUrl(safe, row.locale)}
                target="_blank"
                rel="noreferrer"
                className="text-primary hover:underline"
              >
                {path}
              </a>
            ) : (
              <span key={path} className="text-muted-foreground">
                {path}
              </span>
            ),
          )}
        </p>
      ) : (
        row.intent === "help" && <p className="text-xs text-amber-600">No docs found</p>
      )}
    </li>
  );
}
