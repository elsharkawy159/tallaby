"use client";

import { useState } from "react";
import { Banknote, CalendarClock, Columns3, Plus, Star, UsersRound, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { FIXED_STAGES, JOB_CURRENCIES, MAX_CRITERIA, MAX_STAGES, SALARY_PERIODS, STAGE_KINDS, totalWeight, type Criterion, type StageKind } from "@workspace/lib/careers";
import type { JobInput } from "@workspace/lib/careers/server";
import { Button, Field, FieldRow, IconButton, Note, SectionCard, SelectInput, TextInput, Toggle } from "@/components/ui";
import { CheckList, MomentInput, NumberInput } from "@/components/ui/inputs.client";
import { SortableList } from "@/components/ui/sortable-list.client";
import { orderStages } from "@/lib/team/editor.lib";
import { readyScorecard, SCORECARD_KEYS } from "@/lib/team/library.lib";
import type { Colleague, JobChange } from "./editor.client";

const newId = () => crypto.randomUUID();
const ADDABLE = STAGE_KINDS.filter((kind) => !FIXED_STAGES.includes(kind));
type Props = { job: JobInput; change: JobChange; editable: boolean; mayPublish: boolean; colleagues: Colleague[] };

export function SettingsTab({ job, change, editable, mayPublish, colleagues }: Props) {
  const t = useTranslations("team.settingsTab");
  const tTerms = useTranslations("terms");
  const { pay } = job;
  const having = (role: string) => colleagues.filter(({ roles }) => roles.includes(role));
  return (
    <>
      <SectionCard icon={CalendarClock} title={t("publishing")}>
        <FieldRow>
          <MomentInput id="job-publish" label={t("publishAt")} note={t("publishNote")} value={job.publishAt} onValue={(publishAt) => change({ publishAt })} />
          <MomentInput id="job-deadline" label={t("deadline")} note={t("deadlineNote")} value={job.deadline} onValue={(deadline) => change({ deadline })} />
          <Field label={t("startsOn")} htmlFor="job-starts">
            <TextInput id="job-starts" type="date" value={job.startsOn ?? ""} onChange={(event) => change({ startsOn: event.target.value || null })} />
          </Field>
          <Field label={t("hours")} htmlFor="job-hours" note={t("hoursNote")}>
            <TextInput id="job-hours" dir="auto" maxLength={120} value={job.workingHours} onChange={(event) => change({ workingHours: event.target.value })} />
          </Field>
        </FieldRow>
        <Toggle label={t("unlisted")} checked={job.unlisted} onChange={(event) => change({ unlisted: event.target.checked })} />
      </SectionCard>

      {pay && (
        <SectionCard icon={Banknote} title={t("pay")} description={t("payNote")}>
          <FieldRow className="grid-cols-4 max-[900px]:grid-cols-2">
            <Field label={t("payMin")} htmlFor="pay-min">
              <NumberInput id="pay-min" value={pay.min} onValue={(min) => change({ pay: { ...pay, min } })} />
            </Field>
            <Field label={t("payMax")} htmlFor="pay-max">
              <NumberInput id="pay-max" value={pay.max} onValue={(max) => change({ pay: { ...pay, max } })} />
            </Field>
            <Field label={t("currency")} htmlFor="pay-currency">
              <SelectInput id="pay-currency" value={pay.currency} onChange={(event) => change({ pay: { ...pay, currency: event.target.value as typeof pay.currency } })}>
                {JOB_CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {tTerms(`currency.${code}`)}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <Field label={t("period")} htmlFor="pay-period">
              <SelectInput id="pay-period" value={pay.period} onChange={(event) => change({ pay: { ...pay, period: event.target.value as typeof pay.period } })}>
                {SALARY_PERIODS.map((period) => (
                  <option key={period} value={period}>
                    {tTerms(`period.${period}`)}
                  </option>
                ))}
              </SelectInput>
            </Field>
          </FieldRow>
          <Toggle label={t("payPublic")} checked={pay.public} onChange={(event) => change({ pay: { ...pay, public: event.target.checked } })} />
        </SectionCard>
      )}

      {mayPublish && (
        <SectionCard icon={UsersRound} title={t("people")} description={t("peopleNote")}>
          {(["recruiters", "managers"] as const).map((key) => {
            const options = having(key === "recruiters" ? "recruiter" : "hiring_manager");
            return options.length > 0 ? <CheckList key={key} label={t(key)} options={options} value={job[key]} onChange={(ids) => change({ [key]: ids })} /> : <p key={key} className="text-[13px] text-(--s-subtle)">{t(`no_${key}`)}</p>;
          })}
        </SectionCard>
      )}

      <Stages job={job} change={change} editable={editable} />
      <Scorecard criteria={job.scorecard} change={(scorecard) => change({ scorecard })} />
    </>
  );
}

function Stages({ job, change, editable }: { job: JobInput; change: JobChange; editable: boolean }) {
  const t = useTranslations("team.settingsTab");
  const tKinds = useTranslations("team.stageKinds");
  const tWords = useTranslations("team.words");
  const locale = useLocale();
  const [kind, setKind] = useState<StageKind>("interview");
  const { stages } = job;
  return (
    <SectionCard icon={Columns3} title={t("stages")} description={t("stagesNote")}>
      <SortableList
        id="job-stages"
        items={stages}
        getId={(stage) => stage.id}
        disabled={!editable}
        handleLabel={(stage) => t("dragStage", { name: stage.name[locale as "ar"] || tKinds(stage.kind) })}
        onReorder={(next) => change({ stages: orderStages(next) })}
        renderItem={(stage, index, { handle }) => (
          <div className="flex items-center gap-2 rounded-(--s-r-field) border border-(--s-field) bg-(--s-surface) p-1.5">
            {stage.kind === "applied" ? <span className="w-8 shrink-0 max-[600px]:w-10" /> : handle}
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
              {(["ar", "en"] as const).map((language) => (
                <TextInput key={language} aria-label={`${t("stage", { number: index + 1 })} · ${tWords(language)}`} dir={language === "ar" ? "rtl" : "ltr"} maxLength={60} value={stage.name[language]} onChange={(event) => change({ stages: stages.map((other) => (other.id === stage.id ? { ...other, name: { ...other.name, [language]: event.target.value } } : other)) })} />
              ))}
            </div>
            <span className="w-24 shrink-0 text-center text-xs text-(--s-subtle) max-[600px]:hidden">{tKinds(stage.kind)}</span>
            <IconButton aria-label={t("removeStage", { number: index + 1 })} disabled={FIXED_STAGES.includes(stage.kind)} onClick={() => change({ stages: stages.filter((other) => other.id !== stage.id) })}>
              <X aria-hidden />
            </IconButton>
          </div>
        )}
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-[190px]">
          <SelectInput aria-label={t("stageKind")} value={kind} onChange={(event) => setKind(event.target.value as StageKind)}>
            {ADDABLE.map((option) => (
              <option key={option} value={option}>
                {tKinds(option)}
              </option>
            ))}
          </SelectInput>
        </div>
        <Button
          variant="outline"
          disabled={stages.length >= MAX_STAGES}
          onClick={() => {
            // Before the stages that end it.
            const at = stages.findIndex((stage) => stage.kind === "hired");
            change({ stages: [...stages.slice(0, at), { id: newId(), kind, name: { ar: tKinds(kind), en: "" } }, ...stages.slice(at)] });
          }}
        >
          <Plus aria-hidden />
          {t("addStage")}
        </Button>
      </div>
    </SectionCard>
  );
}

function Scorecard({ criteria, change }: { criteria: Criterion[]; change: (criteria: Criterion[]) => void }) {
  const t = useTranslations("team.settingsTab");
  const locale = useLocale();
  const total = totalWeight(criteria);
  const set = (id: string, over: Partial<Criterion>) => change(criteria.map((criterion) => (criterion.id === id ? { ...criterion, ...over } : criterion)));
  return (
    <SectionCard icon={Star} title={t("scorecard")} description={t("scorecardNote")}>
      {criteria.length === 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {SCORECARD_KEYS.map((key) => (
            <Button key={key} variant="outline" size="sm" onClick={() => change(readyScorecard(key, locale, newId))}>
              {t(`ready.${key}`)}
            </Button>
          ))}
        </div>
      )}
      {criteria.map((criterion, index) => (
        <div key={criterion.id} className="flex flex-wrap items-center gap-2 rounded-(--s-r-field) border border-(--s-field) bg-(--s-surface) p-2.5">
          <TextInput aria-label={t("criterion", { number: index + 1 })} placeholder={t("criterionPlaceholder")} dir="auto" maxLength={80} value={criterion.name} onChange={(event) => set(criterion.id, { name: event.target.value })} className="min-w-[180px] flex-[2]" />
          <TextInput aria-label={t("criterionAbout", { number: index + 1 })} placeholder={t("aboutPlaceholder")} dir="auto" maxLength={300} value={criterion.description} onChange={(event) => set(criterion.id, { description: event.target.value })} className="min-w-[200px] flex-[3]" />
          <span className="flex items-center gap-1.5 text-sm text-(--s-muted)">
            <NumberInput aria-label={t("weight", { number: index + 1 })} value={criterion.weight} onValue={(weight) => weight && Number.isInteger(weight) && weight >= 1 && weight <= 100 && set(criterion.id, { weight })} className="w-[70px]" />%
          </span>
          <Toggle label={t("explain")} checked={criterion.explain} onChange={(event) => set(criterion.id, { explain: event.target.checked })} />
          <IconButton aria-label={t("removeCriterion", { number: index + 1 })} onClick={() => change(criteria.filter(({ id }) => id !== criterion.id))}>
            <X aria-hidden />
          </IconButton>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="outline" size="sm" disabled={criteria.length >= MAX_CRITERIA} onClick={() => change([...criteria, { id: newId(), name: "", description: "", weight: Math.max(1, 100 - total), explain: false }])}>
          <Plus aria-hidden />
          {t("addCriterion")}
        </Button>
        {criteria.length > 0 && <b className={cn("text-sm", total === 100 ? "text-success" : "text-destructive")}>{t("total", { total })}</b>}
      </div>
      {criteria.length > 0 && total !== 100 && <Note tone="amber">{t("totalNote")}</Note>}
    </SectionCard>
  );
}
