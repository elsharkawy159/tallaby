"use client";

import { useRef, useState } from "react";
import { History, Languages, Tag } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { fillMessage, MESSAGE_CATEGORIES, MESSAGE_CHANNELS, MESSAGE_LENGTH, MESSAGE_LOCALES, MESSAGE_WORDS, SAMPLE_VALUES, say, unknownWords, type CareersLocale, type MessageCategory, type MessageChannel, type TemplateInput, type Words } from "@workspace/lib/careers";
import type { TemplateVersion } from "@workspace/lib/careers/server";
import { listTemplateVersions, saveTemplate } from "@/actions/messages";
import { TeamError, useTeamToast } from "@/components/team/team-error.client";
import { Button, Field, FieldRow, invalidProps, PageHeader, SectionCard, SelectInput, TextArea, TextInput } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { formatDate } from "@/lib/i18n/format.lib";
import type { TeamResult } from "@/lib/team-action.server";
import { useServerAction } from "@/lib/use-server-action.client";
import type { Place } from "./templates.client";

/** `current` is the template being changed, null for a new one. `place` names its job or department, which may be put away by now. */
export type Editing = TemplateInput & { current: { id: string; version: number } | null; place?: Words };
type Texts = { subject: Words; body: Words };
type Part = keyof Texts;

export function TemplateForm({ start, everywhere, departments, jobs, onClose }: { start: Editing; everywhere: boolean; departments: Place[]; jobs: Place[]; onClose: () => void }) {
  const t = useTranslations("team.templates");
  const router = useRouter();
  const locale = useLocale();
  const answer = useTeamToast();
  const [values, setValues] = useState({ channel: start.channel, category: start.category, name: start.name });
  const [place, setPlace] = useState(() => (start.jobId ? `job:${start.jobId}` : start.departmentId ? `department:${start.departmentId}` : everywhere ? "" : `job:${jobs[0]?.id}`));
  const [texts, setTexts] = useState<Texts>({ subject: start.subject, body: start.body });
  const [versions, setVersions] = useState<TemplateVersion[] | null>(null);
  /** Where a word goes: the text that was typed in last, or the message in the language of the page. */
  const last = useRef<{ part: Part; locale: CareersLocale; box: HTMLInputElement | HTMLTextAreaElement } | null>(null);
  const save = useServerAction(saveTemplate, { ok: false, error: "generic" } as TeamResult, (result) => {
    if (!result.ok) return;
    answer(result, t("saved"));
    router.refresh();
    onClose();
  });
  const load = useServerAction(listTemplateVersions, { ok: false, error: "generic" } as Awaited<ReturnType<typeof listTemplateVersions>>, (result) => {
    if (answer(result) && result.ok) setVersions(result.versions);
  });

  const email = values.channel === "email";
  const write = (part: Part, to: CareersLocale, text: string) => setTexts((now) => ({ ...now, [part]: { ...now[part], [to]: text } }));
  const insert = (word: string) => {
    const to: CareersLocale = locale === "en" ? "en" : "ar";
    const first = document.getElementById(`template-body-${to}`) as HTMLTextAreaElement | null;
    const at = last.current?.box.isConnected ? last.current : first && { part: "body" as const, locale: to, box: first };
    if (!at) return;
    at.box.setRangeText(word, at.box.selectionStart ?? 0, at.box.selectionEnd ?? 0, "end");
    write(at.part, at.locale, at.box.value);
    at.box.focus();
  };
  const problem = (part: Part, to: CareersLocale) => {
    const unknown = unknownWords(texts[part][to]);
    if (unknown.length) return t("unknown", { words: unknown.join(" ") });
    // An email in a language needs both its parts.
    return email && !texts[part][to].trim() && texts[part === "body" ? "subject" : "body"][to].trim() ? t(part === "body" ? "bodyMissing" : "subjectMissing") : null;
  };
  const parts: Part[] = email ? ["subject", "body"] : ["body"];
  const wrong = MESSAGE_LOCALES.some((to) => parts.some((part) => problem(part, to))) || !MESSAGE_LOCALES.some((to) => texts.body[to].trim());
  const submit = () => {
    const [kind, id] = place.split(":");
    save.run(start.current, { ...values, departmentId: kind === "department" ? id! : null, jobId: kind === "job" ? id! : null, subject: email ? texts.subject : { ar: "", en: "" }, body: texts.body });
  };
  // Its own job or department, when it is no longer on the list.
  const own = start.place && start.current && ![...jobs, ...departments].some(({ id }) => id === (start.jobId ?? start.departmentId)) ? { value: start.jobId ? `job:${start.jobId}` : `department:${start.departmentId}`, name: start.place } : null;

  const text = (part: Part, to: CareersLocale) => {
    const id = `template-${part}-${to}`;
    const error = problem(part, to);
    const box = {
      id,
      dir: to === "ar" ? "rtl" : "ltr",
      value: texts[part][to],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => write(part, to, event.target.value),
      onFocus: (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => void (last.current = { part, locale: to, box: event.currentTarget }),
      ...invalidProps(id, error),
    } as const;
    return (
      <Field label={t(part)} htmlFor={id} error={error}>
        {part === "subject" ? <TextInput {...box} maxLength={200} /> : <TextArea {...box} maxLength={MESSAGE_LENGTH[values.channel]} className="min-h-56" />}
      </Field>
    );
  };

  return (
    <form
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="contents"
    >
      <PageHeader
        title={start.current ? t("editTitle") : t("newTitle")}
        actions={
          start.current && (
            <Button variant="outline" disabled={load.pending} onClick={() => (versions ? setVersions(null) : load.run(start.current!.id))}>
              <History aria-hidden />
              {t(versions ? "hideVersions" : "versions")}
            </Button>
          )
        }
      />
      {versions && (
        <SectionCard icon={History} title={t("versions")} description={t("versionsNote")}>
          <ul className="flex flex-col">
            {versions.map(({ version, subject, body, by, createdAt }) => (
              <li key={version} className="flex items-center gap-3 border-b border-(--s-line-soft) py-2.5 text-[13px] last:border-b-0">
                <span className="min-w-0 flex-1">
                  <b className="block text-(--s-ink)">{t("version", { version })}</b>
                  <span className="block text-xs text-(--s-subtle)">
                    {formatDate(createdAt, locale)}
                    {by && (
                      <>
                        {" · "}
                        <bdi>{by}</bdi>
                      </>
                    )}
                  </span>
                  <span className="block truncate text-xs text-(--s-subtle)">
                    <bdi>{say(body, locale) || body.ar || body.en}</bdi>
                  </span>
                </span>
                <Button variant="mini" size="sm" onClick={() => setTexts({ subject, body })}>
                  {t("use")}
                </Button>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
      <SectionCard icon={Tag} title={t("about")}>
        <Field label={t("name")} htmlFor="template-name" note={t("nameNote")}>
          <TextInput id="template-name" required maxLength={80} dir="auto" value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
        </Field>
        <FieldRow>
          <Field label={t("channel")} htmlFor="template-channel">
            <SelectInput id="template-channel" value={values.channel} onChange={(event) => setValues({ ...values, channel: event.target.value as MessageChannel })}>
              {MESSAGE_CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {t(channel)}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label={t("category")} htmlFor="template-category">
            <SelectInput id="template-category" value={values.category} onChange={(event) => setValues({ ...values, category: event.target.value as MessageCategory })}>
              {MESSAGE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {t(`categories.${category}`)}
                </option>
              ))}
            </SelectInput>
          </Field>
        </FieldRow>
        <Field label={t("place")} htmlFor="template-place">
          <SelectInput id="template-place" value={place} onChange={(event) => setPlace(event.target.value)}>
            {everywhere && <option value="">{t("everyJob")}</option>}
            {own && <option value={own.value}>{say(own.name, locale)}</option>}
            {departments.length > 0 && (
              <optgroup label={t("departments")}>
                {departments.map(({ id, name }) => (
                  <option key={id} value={`department:${id}`}>
                    {say(name, locale)}
                  </option>
                ))}
              </optgroup>
            )}
            {jobs.length > 0 && (
              <optgroup label={t("jobs")}>
                {jobs.map(({ id, name }) => (
                  <option key={id} value={`job:${id}`}>
                    {say(name, locale)}
                  </option>
                ))}
              </optgroup>
            )}
          </SelectInput>
        </Field>
        <div className="flex flex-col gap-2">
          <p id="template-words" className="text-(length:--s-fs-md) font-bold text-(--s-text)">
            {t("words")}
          </p>
          <p className="text-xs text-(--s-subtle)">{t("wordsNote")}</p>
          <div role="group" aria-labelledby="template-words" className="flex flex-wrap gap-2">
            {MESSAGE_WORDS.map((word) => (
              // Keeps the caret where it was.
              <Button key={word} variant="mini" size="sm" onMouseDown={(event) => event.preventDefault()} onClick={() => insert(`{${word}}`)}>
                {t(`word.${word}`)}
              </Button>
            ))}
          </div>
        </div>
      </SectionCard>
      {MESSAGE_LOCALES.map((to) => (
        <SectionCard key={to} icon={Languages} title={t(`in.${to}`)} description={t("languageNote")}>
          {parts.map((part) => (
            <div key={part}>{text(part, to)}</div>
          ))}
          {texts.body[to].trim() && (
            <div className="rounded-(--s-r-field) bg-(--s-tint) p-4">
              <p className="mb-2 text-xs font-semibold text-(--s-subtle)">{t("preview")}</p>
              <div dir={to === "ar" ? "rtl" : "ltr"} className="text-[13px] leading-[1.8] [overflow-wrap:anywhere] whitespace-pre-wrap text-(--s-text)">
                {email && <b className="block text-(--s-ink)">{fillMessage(texts.subject[to], SAMPLE_VALUES[to])}</b>}
                {fillMessage(texts.body[to], SAMPLE_VALUES[to])}
              </div>
            </div>
          )}
        </SectionCard>
      ))}
      <TeamError result={save.result} />
      <div className="flex gap-2">
        <Button type="submit" disabled={save.pending || wrong}>
          {t("save")}
        </Button>
        <Button variant="outline" onClick={onClose}>
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
