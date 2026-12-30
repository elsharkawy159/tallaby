"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, Copy, Eye, Link2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { cn } from "@workspace/ui/lib/utils";
import { formProblems, JOB_MOVES, jobState, RECRUITER_MOVES, say, type JobStatus as Status, type Question, type Words } from "@workspace/lib/careers";
import type { JobDraft, JobInput } from "@workspace/lib/careers/server";
import { duplicateJob, moveJob, saveJob } from "@/actions/jobs";
import { JobStatus } from "@/components/team/job-status";
import { useTeamToast } from "@/components/team/team-error.client";
import { Button, Note, PageHeader } from "@/components/ui";
import { Confirm } from "@/components/ui/confirm.client";
import { Link, useRouter } from "@/i18n/navigation";
import { saveProblem } from "@/lib/team/editor.lib";
import type { TeamActionError } from "@/lib/team-action.server";
import { DetailsTab } from "./details-tab.client";
import { FormTab } from "./form-tab.client";
import { SettingsTab } from "./settings-tab.client";

export type Colleague = { id: string; label: string; roles: readonly string[] };
export type JobChange = (over: Partial<JobInput>) => void;

const TABS = ["details", "form", "settings"] as const;
const AUTOSAVE_MS = 1200;
/** Taken off the site, or away from the lists: asked about first. */
const ASKED: readonly Status[] = ["closed", "archived"];

const currentTime = () => Date.now();

type Props = { job: JobDraft; now: number; mayEdit: boolean; mayPublish: boolean; departments: { id: string; name: Words }[]; colleagues: Colleague[]; otherJobs: { id: string; title: Words }[]; asked: Question[]; origin: string };

export function JobEditor({ job, now: loadedAt, mayEdit, mayPublish, departments, colleagues, otherJobs, asked, origin }: Props) {
  const { id, status: startStatus, revision: startRevision, applications, formLive: _formLive, ...input } = job;
  const t = useTranslations("team.editor");
  const tErrors = useTranslations("team.errors");
  const locale = useLocale();
  const router = useRouter();
  const answer = useTeamToast();
  const [draft, setDraft] = useState<JobInput>(input);
  const [saved, setSaved] = useState<JobInput>(draft);
  const [status, setStatus] = useState<Status>(startStatus);
  const [now, setNow] = useState(loadedAt);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ of: JobInput; why: TeamActionError } | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("details");
  const revision = useRef(startRevision);

  const dirty = draft !== saved;
  const isDraft = status === "draft";
  const editable = mayEdit && status !== "archived" && (mayPublish || isDraft);
  const half = saveProblem(draft);
  const change: JobChange = (over) => setDraft((before) => ({ ...before, ...over }));

  /** True once this version is on the server. */
  const save = async (): Promise<boolean> => {
    if (!dirty) return true;
    if (half || busy) return false;
    const sending = draft;
    setBusy(true);
    let result: Awaited<ReturnType<typeof saveJob>>;
    try {
      result = await saveJob(id, revision.current, sending);
    } catch {
      result = { ok: false, error: "generic" };
    }
    setBusy(false);
    if (!result.ok) {
      setError({ of: sending, why: result.error });
      return false;
    }
    revision.current = result.revision;
    setError(null);
    setSaved(sending);
    return true;
  };

  // A draft saves itself. What people can already see changes only with Save.
  useEffect(() => {
    if (!isDraft || !editable || !dirty || half || busy || error?.of === draft || error?.why === "stale") return;
    const timer = setTimeout(save, AUTOSAVE_MS);
    return () => clearTimeout(timer);
    // `save` is new on each render and reads the same values as this list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, dirty, half, busy, isDraft, editable, error]);

  useEffect(() => {
    if (!dirty) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty]);

  const move = async (to: Status) => {
    if (!(await save())) return;
    setBusy(true);
    let result: Awaited<ReturnType<typeof moveJob>>;
    try {
      result = await moveJob(id, revision.current, to);
    } catch {
      result = { ok: false, error: "generic" };
    }
    setBusy(false);
    if (!result.ok) return setError({ of: draft, why: result.error });
    revision.current = result.revision;
    setError(null);
    setStatus(to);
    const at = currentTime();
    setNow(at);
    if (to === "published" && !draft.publishAt) {
      // The server gives a job its date the first time it goes live.
      const live = { ...draft, publishAt: new Date(at).toISOString() };
      setDraft((before) => (before === draft ? live : { ...before, publishAt: live.publishAt }));
      setSaved(live);
    }
    toast.success(t(`moved.${to}`));
    router.refresh();
  };
  const duplicate = async () => {
    setBusy(true);
    const result = await duplicateJob(id).catch(() => ({ ok: false, error: "generic" }) as const);
    setBusy(false);
    if (answer(result, t("duplicated")) && result.ok) router.push(`/team/jobs/${result.id}`);
  };

  const state = jobState({ status, publishAt: draft.publishAt, deadline: draft.deadline }, now);
  const moves = !mayEdit ? [] : ((mayPublish ? JOB_MOVES[status].filter((to) => to !== "pending_approval") : RECRUITER_MOVES[status]) ?? []);
  const url = `${origin}/jobs/${saved.slug}`;
  const problems = formProblems(draft.form, asked);
  const saveState = half ? t(`half.${half}`) : busy ? t("saving") : dirty ? t("unsaved") : t("saved");

  return (
    <>
      <PageHeader
        back={{ href: "/team/jobs", label: t("back") }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <bdi className="[overflow-wrap:anywhere]">{say(draft.title, locale) || t("untitled")}</bdi>
            <JobStatus state={state} />
          </span>
        }
        description={editable && <span role="status">{saveState}</span>}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/team/jobs/${id}/preview`} target="_blank">
                <Eye aria-hidden />
                {t("preview")}
              </Link>
            </Button>
            {editable && !isDraft && (
              <Button variant="solid" disabled={busy || !dirty || half !== null} onClick={save}>
                {t("save")}
              </Button>
            )}
            {moves.map((to) =>
              ASKED.includes(to) ? (
                <Confirm key={to} trigger={<Button variant="outline">{t(`to.${to}`)}</Button>} title={t(`ask.${to as "closed"}.title`)} body={t(`ask.${to as "closed"}.body`)} action={t(`to.${to}`)} danger={false} pending={busy} onConfirm={(close) => void move(to).then(close)} />
              ) : (
                <Button key={to} variant={to === "published" || to === "pending_approval" ? "amber" : "outline"} disabled={busy || half !== null} onClick={() => move(to)}>
                  {t(`to.${to}`)}
                </Button>
              ),
            )}
          </>
        }
      />
      {error && (
        <Note role="alert" tone="danger" icon={AlertCircle}>
          {tErrors(error.why)}
          {error.why === "stale" && (
            <Button variant="mini" size="sm" className="ms-2" onClick={() => window.location.reload()}>
              {t("reload")}
            </Button>
          )}
        </Note>
      )}
      {!editable && mayEdit && status === "archived" && <Note>{t("archivedNote")}</Note>}
      {!editable && mayEdit && status !== "archived" && <Note>{t("approvedNote")}</Note>}
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-(--s-muted)">
        {(state === "published" || state === "scheduled") && (
          <Button
            variant="mini"
            size="sm"
            onClick={() =>
              navigator.clipboard.writeText(url).then(
                () => toast.success(t("copied")),
                () => toast.error(url),
              )
            }
          >
            <Link2 aria-hidden />
            {t("copyLink")}
          </Button>
        )}
        {applications > 0 && (
          <Link href={`/team/applications?job=${id}`} className="inline-flex min-h-9 items-center font-semibold text-(--s-link) hover:underline">
            {t("applications", { count: applications })}
          </Link>
        )}
        {mayEdit && (
          <Button variant="mini" size="sm" disabled={busy || dirty} onClick={duplicate}>
            <Copy aria-hidden />
            {t("duplicate")}
          </Button>
        )}
      </div>
      <div role="tablist" aria-label={t("sections")} className="flex gap-1 overflow-x-auto border-b [scrollbar-width:none] border-(--s-line)">
        {TABS.map((key, index) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`tab-${key}`}
            aria-selected={tab === key}
            aria-controls="tab-panel"
            tabIndex={tab === key ? 0 : -1}
            onClick={() => setTab(key)}
            onKeyDown={(event) => {
              const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
              if (!by) return;
              const next = TABS[(index + by * (locale === "ar" ? -1 : 1) + TABS.length) % TABS.length]!;
              setTab(next);
              document.getElementById(`tab-${next}`)?.focus();
            }}
            className={cn("inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 border-b-[3px] border-transparent px-4 text-sm font-semibold text-(--s-muted) hover:text-(--s-ink)", tab === key && "border-(--s-primary) text-(--s-ink)")}
          >
            {t(`tabs.${key}`)}
            {key === "form" && problems.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-destructive-soft px-1.5 text-xs text-destructive">{problems.length}</span>}
          </button>
        ))}
      </div>
      <fieldset key={tab} id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} disabled={!editable} className="flex min-w-0 flex-col gap-(--s-gap-page)">
        {tab === "details" ? (
          <DetailsTab job={draft} change={change} departments={departments} editable={editable} origin={origin} />
        ) : tab === "form" ? (
          <FormTab form={draft.form} change={(form) => change({ form })} editable={editable} asked={asked} problems={problems} otherJobs={otherJobs} />
        ) : (
          <SettingsTab job={draft} change={change} editable={editable} mayPublish={mayPublish} colleagues={colleagues} />
        )}
      </fieldset>
    </>
  );
}
