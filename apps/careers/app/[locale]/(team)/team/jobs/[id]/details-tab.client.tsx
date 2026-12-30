"use client";

import { useRef, useState } from "react";
import { FileText, ListChecks } from "lucide-react";
import { useLocale, useMessages, useTranslations } from "next-intl";
import { EMPLOYMENT_TYPES, JOB_COUNTRIES, say, WORKPLACE_TYPES, type Words } from "@workspace/lib/careers";
import type { JobInput } from "@workspace/lib/careers/server";
import { RichTextEditor, type RichTextEditorLabels } from "@workspace/tiptap";
import { Field, FieldRow, SectionCard, SelectInput, TextInput } from "@/components/ui";
import { NumberInput, WordsField } from "@/components/ui/inputs.client";
import type { JobChange } from "./editor.client";

type Props = { job: JobInput; change: JobChange; departments: { id: string; name: Words }[]; editable: boolean; origin: string };

export function DetailsTab({ job, change, departments, editable, origin }: Props) {
  const t = useTranslations("team.details");
  const tTerms = useTranslations("terms");
  const tWords = useTranslations("team.words");
  const locale = useLocale();
  const labels = (useMessages() as unknown as { team: { richText: RichTextEditorLabels } }).team.richText;
  const [language, setLanguage] = useState<"ar" | "en">(job.description.ar || !job.description.en ? "ar" : "en");
  // The editor tidies a text as it opens and reports that too. Only what a person does is a change.
  const touched = useRef(false);
  const touch = () => void (touched.current = true);
  const countries = new Intl.DisplayNames([locale], { type: "region" });
  return (
    <>
      <SectionCard icon={ListChecks} title={t("title")}>
        <WordsField label={t("name")} value={job.title} onChange={(title) => change({ title })} maxLength={120} required />
        <FieldRow>
          <Field label={t("department")} htmlFor="job-department">
            <SelectInput id="job-department" value={job.departmentId ?? ""} onChange={(event) => change({ departmentId: event.target.value || null })}>
              <option value="">{t("noDepartment")}</option>
              {departments.map(({ id, name }) => (
                <option key={id} value={id}>
                  {say(name, locale)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t("employment")} htmlFor="job-employment">
            <SelectInput id="job-employment" value={job.employmentType} onChange={(event) => change({ employmentType: event.target.value as JobInput["employmentType"] })}>
              {EMPLOYMENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {tTerms(`employment.${type}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t("workplace")} htmlFor="job-workplace">
            <SelectInput id="job-workplace" value={job.workplaceType} onChange={(event) => change({ workplaceType: event.target.value as JobInput["workplaceType"] })}>
              {WORKPLACE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {tTerms(`workplace.${type}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t("country")} htmlFor="job-country">
            <SelectInput id="job-country" value={job.country} onChange={(event) => change({ country: event.target.value as JobInput["country"] })}>
              {JOB_COUNTRIES.map((code) => (
                <option key={code} value={code}>
                  {countries.of(code)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t("city")} htmlFor="job-city" hint={job.workplaceType === "remote" ? t("optional") : undefined}>
            <TextInput id="job-city" dir="auto" maxLength={120} value={job.location} onChange={(event) => change({ location: event.target.value })} />
          </Field>
          <Field label={t("vacancies")} htmlFor="job-vacancies">
            <NumberInput id="job-vacancies" value={job.vacancies} onValue={(value) => value && Number.isInteger(value) && value >= 1 && value <= 999 && change({ vacancies: value })} />
          </Field>
        </FieldRow>
        <Field label={t("slug")} htmlFor="job-slug" note={<bdi dir="ltr">{`${origin}/jobs/${job.slug}`}</bdi>}>
          <TextInput id="job-slug" dir="ltr" maxLength={80} value={job.slug} onChange={(event) => change({ slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-") })} className="rtl:text-right" />
        </Field>
      </SectionCard>
      <SectionCard
        icon={FileText}
        title={t("description")}
        description={t("descriptionNote")}
        action={
          <div role="group" aria-label={t("language")} className="flex rounded-full border border-(--s-field) p-0.5">
            {(["ar", "en"] as const).map((option) => (
              <button key={option} type="button" aria-pressed={language === option} onClick={() => setLanguage(option)} className="h-9 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold text-(--s-muted) aria-pressed:bg-(--s-solid) aria-pressed:text-(--s-solid-fg)">
                {tWords(option)}
              </button>
            ))}
          </div>
        }
      >
        <div onPointerDownCapture={touch} onFocusCapture={touch} onDropCapture={touch}>
          <RichTextEditor key={language} value={job.description[language]} onChange={(html) => touched.current && change({ description: { ...job.description, [language]: html } })} dir={language === "ar" ? "rtl" : "ltr"} disabled={!editable} labels={labels} tables images={false} ariaLabel={`${t("description")} · ${tWords(language)}`} placeholder={t("descriptionPlaceholder")} />
        </div>
      </SectionCard>
    </>
  );
}
