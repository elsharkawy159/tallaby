"use client";

import { useState, useTransition } from "react";
import { Bookmark, Download, ListFilter, Plus, Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { comparisonFits, isChoice, OPERATORS_OF, say, STANDARD_FIELDS, standardLabel, standardQuestion, writeApplicationsQuery, type ApplicationsQuery, type Filter, type Question, type Stage } from "@workspace/lib/careers";
import type { SavedView } from "@workspace/lib/careers/server";
import { deleteView, saveView } from "@/actions/applications";
import { ComparisonInput, firstComparison } from "@/components/team/comparison.client";
import { useTeamToast } from "@/components/team/team-error.client";
import { Button, IconButton, SelectInput, TextInput } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import type { Person } from "@/lib/team/people.server";
import { onSubmitFields } from "@/lib/use-server-action.client";

type Field = { key: string; label: string; question: Pick<Question, "type" | "options" | "allowOther"> };
type Props = {
  query: ApplicationsQuery;
  address: string;
  jobs: Person[];
  /** Null when no job is chosen: then only the fields every job shares. */
  questions: Question[] | null;
  stages: Pick<Stage, "id" | "name">[];
  tags: string[];
  people: Person[];
  views: SavedView[];
  /** Whether this person reads contact details and pay, so may search by them. */
  contact: boolean;
  exportHref: string | null;
};

/** Everything here lives in the address, so a filter can be sent to a colleague; the server decides what they see. */
export function Filters({ query, address, jobs, questions, stages, tags, people, views, contact, exportHref }: Props) {
  const t = useTranslations("team.applications");
  const tSource = useTranslations("team.source");
  const locale = useLocale();
  const router = useRouter();
  const answer = useTeamToast();
  const [pending, start] = useTransition();
  const [filters, setFilters] = useState<Filter[]>(query.filters);
  const [match, setMatch] = useState(query.match);
  const [naming, setNaming] = useState(false);

  const fields: Field[] = questions
    ? questions.filter(({ type }) => OPERATORS_OF[type].length > 0).map((question) => ({ key: question.id, label: say(question.label, locale), question }))
    : contact
      ? STANDARD_FIELDS.map((field) => ({ key: field, label: say(standardLabel(field), locale), question: standardQuestion(field, () => field) })).filter(({ question }) => !isChoice(question.type))
      : [];
  const shown = filters.filter(({ field }) => fields.some(({ key }) => key === field));
  const ready = shown.every((filter) => comparisonFits(fields.find(({ key }) => key === filter.field)!.question, filter));

  const go = (over: Partial<ApplicationsQuery>) => start(() => router.push(`/team/applications?${writeApplicationsQuery({ ...query, page: 1, ...over })}`));
  const set = (index: number, filter: Filter | null) => setFilters(shown.flatMap((other, at) => (at === index ? (filter ? [filter] : []) : [other])));

  return (
    <div aria-busy={pending} className="flex flex-col gap-3 border-b border-(--s-line-soft) p-(--s-pad-card) max-[600px]:p-3">
      <form role="search" onSubmit={onSubmitFields((field) => go({ search: field("q").trim() }))} className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-[220px] flex-1 gap-2">
          <TextInput name="q" type="search" defaultValue={query.search} maxLength={100} aria-label={t("search")} placeholder={t(contact ? "search" : "searchName")} />
          <Button type="submit" variant="outline" aria-label={t("searchAction")} className="h-(--s-h-field) px-3.5">
            <Search aria-hidden />
          </Button>
        </div>
        {jobs.length > 0 && (
          <div className="w-[210px] max-[600px]:w-full">
            {/* Stages and questions belong to one job, so a new job starts without them. */}
            <SelectInput aria-label={t("job")} value={query.jobId ?? ""} onChange={(event) => go({ jobId: event.target.value || null, stages: [], filters: [], sorts: [] })}>
              <option value="">{t("allJobs")}</option>
              {jobs.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </div>
        )}
        {stages.length > 0 && (
          <div className="w-[170px] max-[600px]:w-[calc(50%-4px)]">
            <SelectInput aria-label={t("stage")} value={query.stages[0] ?? ""} onChange={(event) => go({ stages: event.target.value ? [event.target.value] : [] })}>
              <option value="">{t("allStages")}</option>
              {stages.map(({ id, name }) => (
                <option key={id} value={id}>
                  {say(name, locale)}
                </option>
              ))}
            </SelectInput>
          </div>
        )}
        {people.length > 0 && (
          <div className="w-[170px] max-[600px]:w-[calc(50%-4px)]">
            <SelectInput aria-label={t("recruiter")} value={query.recruiterId ?? ""} onChange={(event) => go({ recruiterId: event.target.value || null })}>
              <option value="">{t("allRecruiters")}</option>
              <option value="none">{t("noRecruiter")}</option>
              {people.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </SelectInput>
          </div>
        )}
        {tags.length > 0 && (
          <div className="w-[150px] max-[600px]:w-[calc(50%-4px)]">
            <SelectInput aria-label={t("tag")} value={query.tag} onChange={(event) => go({ tag: event.target.value })}>
              <option value="">{t("allTags")}</option>
              {tags.map((tag) => (
                <option key={tag}>{tag}</option>
              ))}
            </SelectInput>
          </div>
        )}
      </form>

      {query.source && (
        <div>
          <Button variant="mini" size="sm" onClick={() => go({ source: "" })}>
            {t("fromSource", { source: tSource.has(query.source as "linkedin") ? tSource(query.source as "linkedin") : query.source })}
            <X aria-hidden />
          </Button>
        </div>
      )}

      {shown.length > 0 && (
        <div role="group" aria-label={t("filters")} className="flex flex-col gap-2 rounded-(--s-r-field) bg-(--s-tint) p-3">
          {shown.length > 1 && (
            <div className="w-[230px]">
              <SelectInput aria-label={t("match")} value={match} onChange={(event) => setMatch(event.target.value as "all" | "any")}>
                <option value="all">{t("matchAll")}</option>
                <option value="any">{t("matchAny")}</option>
              </SelectInput>
            </div>
          )}
          {shown.map((filter, index) => {
            const field = fields.find(({ key }) => key === filter.field)!;
            return (
              <div key={index} className="flex flex-wrap items-center gap-2">
                <div className="w-[260px] max-w-full">
                  <SelectInput
                    aria-label={t("filterField", { number: index + 1 })}
                    value={field.key}
                    onChange={(event) => {
                      const next = fields.find(({ key }) => key === event.target.value)!;
                      set(index, { ...firstComparison(next.question), field: next.key });
                    }}
                  >
                    {fields.map(({ key, label }) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </SelectInput>
                </div>
                <ComparisonInput label={field.label} question={field.question} value={filter} onChange={(value) => set(index, { ...value, field: field.key })} />
                <IconButton aria-label={t("removeFilter", { number: index + 1 })} onClick={() => set(index, null)}>
                  <X aria-hidden />
                </IconButton>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {fields.length > 0 && shown.length < 12 && (
          <Button variant="mini" size="sm" onClick={() => setFilters([...shown, { ...firstComparison(fields[0]!.question), field: fields[0]!.key }])}>
            {shown.length > 0 ? <Plus aria-hidden /> : <ListFilter aria-hidden />}
            {t(shown.length > 0 ? "addFilter" : "byAnswers")}
          </Button>
        )}
        {(shown.length > 0 || query.filters.length > 0) && (
          <Button variant="solid" size="sm" disabled={!ready || pending} onClick={() => go({ filters: shown, match })}>
            {t("apply")}
          </Button>
        )}
        {!questions && jobs.length > 0 && <span className="text-xs text-(--s-subtle)">{t("pickJob")}</span>}
        <span className="flex-1" />
        {views.map((view) => (
          <span key={view.id} className="inline-flex items-center rounded-full border border-(--s-field) bg-(--s-surface) ps-1">
            <button type="button" aria-pressed={view.query === address} onClick={() => start(() => router.push(`/team/applications?${view.query}`))} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[13px] font-semibold text-(--s-body) aria-pressed:text-(--s-link)">
              <Bookmark aria-hidden className="size-3.5" />
              <bdi>{view.name}</bdi>
            </button>
            <IconButton aria-label={t("deleteView", { name: view.name })} onClick={() => start(async () => { if (answer(await deleteView(view.id))) router.refresh(); })}>
              <X aria-hidden />
            </IconButton>
          </span>
        ))}
        {naming ? (
          <form
            onSubmit={onSubmitFields((field) =>
              start(async () => {
                if (!answer(await saveView(field("name"), address), t("viewSaved"))) return;
                setNaming(false);
                router.refresh();
              }),
            )}
            className="flex gap-2"
          >
            <TextInput name="name" autoFocus required maxLength={60} aria-label={t("viewName")} placeholder={t("viewName")} className="w-[180px]" />
            <Button type="submit" variant="solid" size="sm" disabled={pending} className="h-(--s-h-field)">
              {t("save")}
            </Button>
          </form>
        ) : (
          address && (
            <Button variant="mini" size="sm" onClick={() => setNaming(true)}>
              <Bookmark aria-hidden />
              {t("saveView")}
            </Button>
          )
        )}
        {exportHref && (
          <Button asChild variant="mini" size="sm">
            <a href={exportHref} download>
              <Download aria-hidden />
              {t("export")}
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}
