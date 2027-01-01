"use client";

import { useState } from "react";
import { AlertCircle, Search, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { searchLeads } from "@/actions/leads";
import { ListRegion } from "@/components/list-link.client";
import { PagerButtons } from "@/components/pager-buttons.client";
import { Button, Card, EmptyState, Note, TextInput } from "@/components/ui";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { LeadsTable } from "./leads-table";
import { useLeadError } from "./use-lead-error.client";

type Answer = Awaited<ReturnType<typeof searchLeads>>;
const FAILED: Answer = { error: "generic" };

/** Searches every lead of the page's owner, or of their team, whatever the list is filtered by. What is typed never goes into the address. `children` is the list, back once the search is cleared. */
export function LeadsSearch({ team, today, children }: { team: boolean; today: string; children: React.ReactNode }) {
  const t = useTranslations("team.leads.search");
  const say = useLeadError();
  // What the shown answer is for: the field may hold something else by then.
  const [asked, setAsked] = useState<string | null>(null);
  const { pending, result, run, reset } = useServerAction(searchLeads, FAILED);
  const ask = (search: string, page = 1) => {
    setAsked(search);
    run({ search, team, page });
  };
  const clear = (form: HTMLFormElement | null) => {
    setAsked(null);
    reset();
    form?.reset();
    (form?.elements.namedItem("search") as HTMLInputElement | null)?.focus();
  };
  const label = t(team ? "labelTeam" : "label");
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
        <TextInput type="search" name="search" maxLength={100} autoComplete="off" placeholder={t("placeholder")} aria-label={label} className="max-w-[340px] min-w-0 flex-1 max-[600px]:max-w-none" />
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
        {asked === null ? "" : pending ? t("searching") : found ? t("found", { count: found.total }) : ""}
      </p>
      {asked !== null && !pending && result?.error && (
        <Note role="alert" tone="danger" icon={AlertCircle}>
          {say(result.error)}
        </Note>
      )}
      {asked === null ? (
        children
      ) : found ? (
        <Card className={pending ? "pt-3 opacity-60" : "pt-3"}>
          <ListRegion label={label}>{found.total === 0 ? <EmptyState icon={SearchX} title={t("none.title")} description={t("none.body")} /> : <LeadsTable rows={found.rows} today={today} withOwner={team} />}</ListRegion>
          <PagerButtons page={found.page} pages={found.pages} disabled={pending} onPage={(page) => ask(asked, page)} />
        </Card>
      ) : null}
    </>
  );
}
