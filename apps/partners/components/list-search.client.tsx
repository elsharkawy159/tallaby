"use client";

import { useState } from "react";
import { AlertCircle, Search, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LeadError } from "@/actions/leads";
import { ListRegion } from "@/components/list-link.client";
import { useLeadError } from "@/components/leads/use-lead-error.client";
import { PagerButtons } from "@/components/pager-buttons.client";
import { Button, Card, EmptyState, Note, TextInput } from "@/components/ui";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

type Found<Row> = { error: null; rows: Row[]; total: number; page: number; pages: number };
type Props<Row> = {
  search: (input: { search: string; page: number }) => Promise<Found<Row> | { error: LeadError }>;
  label: string;
  /** Said when this person has no such list any more: the page was open before that. */
  unavailable: string;
  /** What can be typed, and what to try when nothing was found, when it isn't a name, a phone or an email. */
  placeholder?: string;
  nothing?: string;
  /** How many were found, in words. */
  count: (total: number) => string;
  table: (rows: Row[]) => React.ReactNode;
  children: React.ReactNode;
};

/** Searches a list of an employee, whatever it is filtered by. What is typed never goes into the address. `children` is the list, back once the search is cleared. */
export function ListSearch<Row>({ search, label, unavailable, placeholder, nothing, count, table, children }: Props<Row>) {
  const t = useTranslations("team.leads.search");
  const say = useLeadError();
  // What the shown answer is for: the field may hold something else by then.
  const [asked, setAsked] = useState<string | null>(null);
  const { pending, result, run, reset } = useServerAction<[{ search: string; page: number }], Found<Row> | { error: LeadError }>(search, { error: "generic" });
  const ask = (words: string, page = 1) => {
    setAsked(words);
    run({ search: words, page });
  };
  const clear = (form: HTMLFormElement | null) => {
    setAsked(null);
    reset();
    form?.reset();
    (form?.elements.namedItem("search") as HTMLInputElement | null)?.focus();
  };
  const found = asked !== null && result?.error === null ? result : null;

  return (
    <>
      <form
        role="search"
        aria-label={label}
        method="post"
        aria-busy={pending}
        className="flex flex-wrap gap-2"
        onSubmit={onSubmitFields((field, form) => {
          const words = field("search").trim();
          if (pending) return;
          if (words) ask(words);
          else clear(form);
        })}
      >
        <TextInput type="search" name="search" maxLength={100} autoComplete="off" placeholder={placeholder ?? t("placeholder")} aria-label={label} className="max-w-[340px] min-w-0 flex-1 max-[600px]:max-w-none" />
        <Button type="submit" variant="outline" className="h-(--s-h-field)">
          <Search aria-hidden />
          {t("submit")}
        </Button>
        {asked !== null && (
          <Button variant="mini" className="h-(--s-h-field) max-[600px]:w-full" onClick={(event) => clear(event.currentTarget.form)}>
            {t("clear")}
          </Button>
        )}
      </form>
      <p role="status" className={asked === null ? "sr-only" : "text-[13px] text-(--s-muted)"}>
        {asked === null ? "" : pending ? t("searching") : found ? count(found.total) : ""}
      </p>
      {asked !== null && !pending && result?.error && (
        <Note role="alert" tone="danger" icon={AlertCircle}>
          {result.error === "not_allowed" ? unavailable : say(result.error)}
        </Note>
      )}
      {asked === null ? (
        children
      ) : found ? (
        <Card className={pending ? "pt-3 opacity-60" : "pt-3"}>
          <ListRegion label={label}>{found.total === 0 ? <EmptyState icon={SearchX} title={t("none.title")} description={nothing ?? t("none.body")} /> : table(found.rows)}</ListRegion>
          <PagerButtons page={found.page} pages={found.pages} disabled={pending} onPage={(page) => ask(asked, page)} />
        </Card>
      ) : null}
    </>
  );
}
