"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3, Rows3, Rows4, Scale } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";
import { cn } from "@workspace/ui/lib/utils";
import { END_STAGES, isStandardField, PAGE_SIZES, say, standardLabel, writeApplicationsQuery, type ApplicationsQuery, type Question, type Stage } from "@workspace/lib/careers";
import type { ApplicationRow } from "@workspace/lib/careers/server";
import { assignRecruiter, moveApplications, tagApplications } from "@/actions/applications";
import { MatchCount } from "@/components/team/matches";
import { useTeamToast } from "@/components/team/team-error.client";
import { Button, DataTable, IconButton, SelectInput, StatusBadge, TextInput, type Column } from "@/components/ui";
import { Confirm } from "@/components/ui/confirm.client";
import { SortableList } from "@/components/ui/sortable-list.client";
import { Link, useRouter } from "@/i18n/navigation";
import { answerText } from "@/lib/i18n/answer.lib";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import { allColumns, columnOf, FIXED_COLUMNS, nextSorts, shownColumns, type FixedColumn } from "@/lib/team/columns.lib";
import { stageTone } from "@/lib/team/stage.lib";
import type { TeamResult } from "@/lib/team-action.server";
import type { Person } from "@/lib/team/people.server";
import { onSubmitFields } from "@/lib/use-server-action.client";

/* What someone set for themselves on this computer. It holds column names, nothing about applicants. */
const CHANGED = "careers:table";
const subscribe = (changed: () => void) => {
  window.addEventListener(CHANGED, changed);
  window.addEventListener("storage", changed);
  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener("storage", changed);
  };
};
function useKept(key: string): [string | null, (value: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    () => null,
  );
  return [
    value,
    (next) => {
      try {
        localStorage.setItem(key, next);
      } catch {
        // Storage is off: the usual columns stay.
      }
      window.dispatchEvent(new Event(CHANGED));
    },
  ];
}

const SORT_BY: Partial<Record<FixedColumn, string>> = { applied: "applied", stage_time: "stage_time", score: "score" };

type Props = { rows: ApplicationRow[]; total: number; query: ApplicationsQuery; questions: Question[] | null; stages: Stage[]; tags: string[]; people: Person[]; jobColumn: boolean };

export function ApplicationsTable({ rows, total, query, questions, stages, tags, people, jobColumn }: Props) {
  const t = useTranslations("team.applications");
  const tColumns = useTranslations("team.columns");
  const tAnswer = useTranslations("answer");
  const tSource = useTranslations("team.source");
  const locale = useLocale();
  const router = useRouter();
  const answer = useTeamToast();
  const [pending, start] = useTransition();
  const [picked, setPicked] = useState<string[]>([]);
  const [stageId, setStageId] = useState("");
  const [now] = useState(() => Date.now());
  const [savedColumns, saveColumns] = useKept(`careers:columns:${query.jobId ?? "all"}`);
  const [density, saveDensity] = useKept("careers:density");

  const all = allColumns(questions);
  const shown = shownColumns(savedColumns, all, !jobColumn);
  const words = { yes: tAnswer("yes"), no: tAnswer("no"), other: tAnswer("other"), comma: tAnswer("comma") };
  const selected = picked.filter((id) => rows.some((row) => row.id === id));
  const mayPick = rows.some(({ manage }) => manage);

  const go = (over: Partial<ApplicationsQuery>) => start(() => router.push(`/team/applications?${writeApplicationsQuery({ ...query, page: 1, ...over })}`));
  const run = (work: () => Promise<TeamResult>, done: string) =>
    start(async () => {
      const result = await work().catch(() => ({ ok: false, error: "generic" }) as const);
      if (!answer(result, done)) return;
      setPicked([]);
      router.refresh();
    });

  const questionOf = (key: string) => questions?.find((question) => columnOf(question) === key);
  const isFixed = (key: string): key is FixedColumn => (FIXED_COLUMNS as readonly string[]).includes(key);
  const nameOf = (key: string): string => {
    if (isFixed(key)) return tColumns(key);
    const question = questionOf(key);
    return say(question?.label ?? (isStandardField(key) ? standardLabel(key) : { ar: "", en: "" }), locale);
  };
  const cellOf = (key: string, row: ApplicationRow): React.ReactNode => {
    if (!isFixed(key)) {
      const given = isStandardField(key) ? row.standard[key] : { answer: row.answers[key], question: questionOf(key) };
      if (!given?.answer || !given.question) return null;
      if (given.answer.fileId)
        return (
          <a href={`/api/files/${given.answer.fileId}`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center font-semibold text-(--s-link) hover:underline">
            {t("openFile")}
          </a>
        );
      const text = answerText(given.question, given.answer, words, locale);
      return text && <bdi className="line-clamp-2 max-w-[260px] [overflow-wrap:anywhere]" title={text}>{text}</bdi>;
    }
    switch (key) {
      case "job":
        return <bdi className="block min-[721px]:min-w-[150px]">{say(row.job, locale)}</bdi>;
      case "stage":
        return <StatusBadge tone={stageTone(row.stage.kind)}>{say(row.stage.name, locale)}</StatusBadge>;
      case "matches":
        return row.matches.length > 0 ? <MatchCount short matches={row.matches} /> : null;
      case "score":
        return row.score === null ? null : <b dir="ltr">{formatNumber(row.score, locale, { maximumFractionDigits: 0 })}%</b>;
      case "applied":
        return <span className="whitespace-nowrap">{formatDate(row.createdAt, locale)}</span>;
      case "stage_time":
        return t("days", { count: Math.max(0, Math.floor((now - Date.parse(row.stageEnteredAt)) / 86_400_000)) });
      case "recruiter":
        return row.recruiter && <bdi>{row.recruiter}</bdi>;
      case "email":
      case "phone":
        return row[key] ? <bdi dir="ltr" className="[overflow-wrap:anywhere]">{row[key]}</bdi> : null;
      case "source":
        return row.source ? (tSource.has(row.source as "linkedin") ? tSource(row.source as "linkedin") : <bdi>{row.source}</bdi>) : null;
      case "tags":
        return row.tags.length > 0 ? <bdi>{row.tags.join(words.comma)}</bdi> : null;
    }
  };
  const head = (by: string, label: string) => {
    const at = query.sorts.findIndex((sort) => sort.by === by);
    const Icon = at < 0 ? ArrowUpDown : query.sorts[at]!.down ? ArrowDown : ArrowUp;
    return (
      <button type="button" title={t("sortHint")} onClick={(event) => go({ sorts: nextSorts(query.sorts, by, event.shiftKey) })} className={cn("-mx-1.5 inline-flex min-h-8 max-w-[220px] cursor-pointer items-center gap-1 rounded-md px-1.5 hover:bg-(--s-hover)", at >= 0 && "text-(--s-ink)")}>
        <span className="truncate">{label}</span>
        <Icon aria-hidden className={cn("size-3.5 shrink-0", at < 0 && "opacity-40")} />
        {at >= 0 && query.sorts.length > 1 && <small>{at + 1}</small>}
      </button>
    );
  };
  const sortable = (by: string | undefined, label: string) => {
    const sort = query.sorts.find((other) => other.by === by);
    return by ? { head: head(by, label), sorted: sort && (sort.down ? ("descending" as const) : ("ascending" as const)) } : {};
  };
  const address = writeApplicationsQuery(query).toString();
  const everyPicked = selected.length > 0 && rows.every(({ id, manage }) => !manage || selected.includes(id));

  const columns: Column<ApplicationRow>[] = [
    {
      key: "name",
      header: t("name"),
      phone: "title",
      ...sortable("name", t("name")),
      cell: (row) => (
        <span className="flex items-center gap-1">
          {row.manage && (
            <label className="-ms-2 grid size-9 shrink-0 cursor-pointer place-items-center">
              <input type="checkbox" aria-label={t("pick", { name: row.name })} checked={selected.includes(row.id)} onChange={(event) => setPicked(event.target.checked ? [...selected, row.id] : selected.filter((id) => id !== row.id))} className="size-[17px] accent-(--s-primary)" />
            </label>
          )}
          <Link href={`/team/applications/${row.id}${address ? `?${address}` : ""}`} className="flex min-h-9 items-center font-bold text-(--s-ink) hover:underline min-[721px]:min-w-[150px]">
            <span className="[overflow-wrap:break-word]">
              <bdi>{row.name}</bdi>
            </span>
          </Link>
        </span>
      ),
    },
    ...shown.map((key): Column<ApplicationRow> => {
      const label = nameOf(key);
      const question = questionOf(key);
      const by = isFixed(key) ? SORT_BY[key] : question ? (question.type === "file" ? undefined : question.id) : key === "cv" ? undefined : key;
      return { key, header: label, phone: key === "stage" ? "end" : "half", cell: (row) => cellOf(key, row), ...sortable(by, label) };
    }),
  ];
  const pages = Math.ceil(total / query.size);
  const target = stages.find(({ id }) => id === stageId);

  return (
    <div aria-busy={pending} className={cn(pending && "opacity-60 transition-opacity")}>
      <div className="flex flex-wrap items-center gap-2 px-(--s-pad-card) py-2.5 max-[600px]:px-3">
        {mayPick && (
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-[13px] text-(--s-muted)">
            <input type="checkbox" checked={everyPicked} onChange={(event) => setPicked(event.target.checked ? rows.filter(({ manage }) => manage).map(({ id }) => id) : [])} className="size-[17px] accent-(--s-primary)" />
            {selected.length > 0 ? t("picked", { count: selected.length }) : t("pickAll")}
          </label>
        )}
        <span className="flex-1" />
        <IconButton aria-label={t(density === "dense" ? "roomy" : "dense")} title={t(density === "dense" ? "roomy" : "dense")} onClick={() => saveDensity(density === "dense" ? "" : "dense")} className="max-[720px]:hidden">
          {density === "dense" ? <Rows3 aria-hidden /> : <Rows4 aria-hidden />}
        </IconButton>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="mini" size="sm">
              <Columns3 aria-hidden />
              {t("columns")}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="max-h-[420px] w-[300px] overflow-y-auto rounded-(--s-r-menu) border-(--s-line) bg-(--s-surface) p-3">
            <p className="mb-2 text-xs text-(--s-subtle)">{t("columnsHint")}</p>
            <SortableList
              id="columns"
              items={shown}
              getId={(key) => key}
              handleLabel={(key) => t("dragColumn", { name: nameOf(key) })}
              onReorder={(next) => saveColumns(JSON.stringify(next))}
              className="gap-0"
              renderItem={(key, _, { handle }) => (
                <div className="flex items-center gap-1 bg-(--s-surface)">
                  {handle}
                  <ColumnBox label={nameOf(key)} checked onChange={() => saveColumns(JSON.stringify(shown.filter((other) => other !== key)))} />
                </div>
              )}
            />
            <div className="mt-1 border-t border-(--s-line-soft) pt-1">
              {all
                .filter((key) => !shown.includes(key))
                .map((key) => (
                  <div key={key} className="flex items-center gap-1 ps-9">
                    <ColumnBox label={nameOf(key)} checked={false} onChange={() => saveColumns(JSON.stringify([...shown, key]))} />
                  </div>
                ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {selected.length > 0 && (
        <div role="group" aria-label={t("picked", { count: selected.length })} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-(--s-line-soft) bg-(--s-tint) px-(--s-pad-card) py-2.5 max-[600px]:px-3">
          {stages.length > 0 ? (
            <div className="flex items-center gap-2">
              <div className="w-[180px]">
                <SelectInput aria-label={t("moveTo")} value={stageId} onChange={(event) => setStageId(event.target.value)}>
                  <option value="">{t("moveTo")}</option>
                  {stages.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {say(name, locale)}
                    </option>
                  ))}
                </SelectInput>
              </div>
              {target &&
                (END_STAGES.includes(target.kind) ? (
                  <Confirm
                    trigger={
                      <Button variant="solid" size="sm">
                        {t("move")}
                      </Button>
                    }
                    title={t("moveAsk", { count: selected.length, stage: say(target.name, locale) })}
                    body={t("moveBody")}
                    action={t("move")}
                    danger={false}
                    pending={pending}
                    onConfirm={(close) => {
                      run(() => moveApplications(selected, target.id), t("moved"));
                      close();
                    }}
                  />
                ) : (
                  <Button variant="solid" size="sm" disabled={pending} onClick={() => run(() => moveApplications(selected, target.id), t("moved"))}>
                    {t("move")}
                  </Button>
                ))}
            </div>
          ) : (
            <span className="text-xs text-(--s-subtle)">{t("moveOneJob")}</span>
          )}
          {people.length > 0 && (
            <div className="w-[180px]">
              <SelectInput aria-label={t("assign")} value="" disabled={pending} onChange={(event) => run(() => assignRecruiter(selected, event.target.value === "none" ? null : event.target.value), t("assigned"))}>
                <option value="">{t("assign")}</option>
                <option value="none">{t("noRecruiter")}</option>
                {people.map(({ id, label }) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </SelectInput>
            </div>
          )}
          <form onSubmit={onSubmitFields((field, _, button) => run(() => tagApplications(selected, field("tag"), button !== "remove"), t("tagged")))} className="flex items-center gap-2">
            <TextInput name="tag" list="all-tags" required maxLength={40} aria-label={t("tag")} placeholder={t("tag")} className="w-[130px]" />
            <datalist id="all-tags">
              {tags.map((tag) => (
                <option key={tag} value={tag} />
              ))}
            </datalist>
            <Button type="submit" variant="outline" size="sm" disabled={pending}>
              {t("addTag")}
            </Button>
            <Button type="submit" name="remove" variant="mini" size="sm" disabled={pending}>
              {t("removeTag")}
            </Button>
          </form>
          {selected.length >= 2 && selected.length <= 4 && new Set(rows.filter(({ id }) => selected.includes(id)).map(({ jobId }) => jobId)).size === 1 && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/team/compare?ids=${selected.join(",")}`}>
                <Scale aria-hidden />
                {t("compare")}
              </Link>
            </Button>
          )}
        </div>
      )}

      <DataTable label={t("title")} columns={columns} rows={rows} dense={density === "dense"} />

      <nav aria-label={t("pages")} className="flex flex-wrap items-center justify-between gap-3 border-t border-(--s-line-soft) px-(--s-pad-card) py-3 text-[13px] text-(--s-muted) max-[600px]:px-3">
        <div className="w-[130px]">
          <SelectInput aria-label={t("size")} value={query.size} onChange={(event) => go({ size: Number(event.target.value) as ApplicationsQuery["size"] })}>
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {t("perPage", { size })}
              </option>
            ))}
          </SelectInput>
        </div>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <Button variant="mini" size="sm" disabled={query.page <= 1 || pending} onClick={() => go({ page: query.page - 1 })}>
              {t("previous")}
            </Button>
            <span>{t("page", { page: query.page, pages })}</span>
            <Button variant="mini" size="sm" disabled={query.page >= pages || pending} onClick={() => go({ page: query.page + 1 })}>
              {t("next")}
            </Button>
          </div>
        )}
      </nav>
    </div>
  );
}

function ColumnBox({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-2 text-[13px] text-(--s-text)">
      <input type="checkbox" checked={checked} onChange={onChange} className="size-4 shrink-0 accent-(--s-primary)" />
      <bdi className="truncate">{label}</bdi>
    </label>
  );
}
