"use client";

import { Plus, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { FILE_KINDS, isChoice, isNumeric, isWritten, MAX_FILE_MB, OPERATORS_OF, QUESTION_TYPES, say, type FormSection, type Question, type QuestionType } from "@workspace/lib/careers";
import { ComparisonInput, firstComparison } from "@/components/team/comparison.client";
import { Button, Field, FieldRow, IconButton, SelectInput, TextInput, Toggle } from "@/components/ui";
import { CheckList, NumberInput, WordsField } from "@/components/ui/inputs.client";
import { changeType } from "@/lib/team/editor.lib";

const newId = () => crypto.randomUUID();
const comparable = ({ type }: Question) => OPERATORS_OF[type].length > 0;

type Props = {
  question: Question;
  /** The questions before it: the only ones a condition may look at. */
  earlier: Question[];
  /** Applicants already answered it, so its type stays. */
  locked: boolean;
  sections: FormSection[];
  sectionId: string;
  onSection: (id: string) => void;
  onChange: (over: Partial<Question>) => void;
};

export function QuestionEditor({ question, earlier, locked, sections, sectionId, onSection, onChange }: Props) {
  const t = useTranslations("team.form");
  const tWords = useTranslations("team.words");
  const tKinds = useTranslations("apply.kinds");
  const locale = useLocale();
  const { id, type } = question;
  const info = type === "info";
  const single = (one: QuestionType) => isChoice(one) && one !== "multiple_choice";
  const types = locked || question.standard ? QUESTION_TYPES.filter((option) => option === type || (single(option) && single(type))) : QUESTION_TYPES;
  const limits = isWritten(type) ? "characters" : type === "number" || type === "salary" ? "numbers" : null;
  const known = earlier.filter(comparable);
  const rules = question.showIf?.rules ?? [];
  const setRules = (next: typeof rules) => onChange({ showIf: next.length > 0 ? { match: question.showIf?.match ?? "all", rules: next } : null });

  return (
    <div className="flex flex-col gap-5">
      <WordsField label={t(info ? "heading" : "label")} value={question.label} onChange={(label) => onChange({ label })} maxLength={300} required={!info} />
      <FieldRow>
        <Field label={t("type")} htmlFor={`${id}-type`} note={locked ? t("typeLocked") : undefined}>
          <SelectInput id={`${id}-type`} value={type} disabled={types.length < 2} onChange={(event) => onChange(changeType(question, event.target.value as QuestionType, newId))}>
            {types.map((option) => (
              <option key={option} value={option}>
                {t(`types.${option}`)}
              </option>
            ))}
          </SelectInput>
        </Field>
        {sections.length > 1 && (
          <Field label={t("inSection")} htmlFor={`${id}-section`}>
            <SelectInput id={`${id}-section`} value={sectionId} onChange={(event) => onSection(event.target.value)}>
              {sections.map((section, index) => (
                <option key={section.id} value={section.id}>
                  {say(section.title, locale) || t("section", { number: index + 1 })}
                </option>
              ))}
            </SelectInput>
          </Field>
        )}
      </FieldRow>
      {!info && <Toggle label={t("requiredToggle")} checked={question.required} onChange={(event) => onChange({ required: event.target.checked })} />}

      {isChoice(type) && (
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-2 text-(length:--s-fs-md) font-bold text-(--s-text)">{t("options")}</legend>
          {question.options.map((option, index) => (
            <div key={option.id} className="flex items-center gap-2">
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
                {(["ar", "en"] as const).map((language) => (
                  <TextInput
                    key={language}
                    aria-label={`${t("option", { number: index + 1 })} · ${tWords(language)}`}
                    placeholder={tWords(language)}
                    dir={language === "ar" ? "rtl" : "ltr"}
                    maxLength={150}
                    value={option.label[language]}
                    onChange={(event) => onChange({ options: question.options.map((other) => (other.id === option.id ? { ...other, label: { ...other.label, [language]: event.target.value } } : other)) })}
                  />
                ))}
              </div>
              <IconButton aria-label={t("removeOption", { number: index + 1 })} disabled={question.options.length <= 1} onClick={() => onChange({ options: question.options.filter((other) => other.id !== option.id) })}>
                <X aria-hidden />
              </IconButton>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Button variant="mini" size="sm" disabled={question.options.length >= 30} onClick={() => onChange({ options: [...question.options, { id: newId(), label: { ar: "", en: "" } }] })}>
              <Plus aria-hidden />
              {t("addOption")}
            </Button>
            <Toggle label={t("allowOther")} checked={question.allowOther} onChange={(event) => onChange({ allowOther: event.target.checked })} />
          </div>
        </fieldset>
      )}
      {limits && (
        <FieldRow>
          <Field label={t(`min.${limits}`)} htmlFor={`${id}-min`}>
            <NumberInput id={`${id}-min`} value={question.min} onValue={(min) => onChange({ min })} />
          </Field>
          <Field label={t(`max.${limits}`)} htmlFor={`${id}-max`}>
            <NumberInput id={`${id}-max`} value={question.max} onValue={(max) => onChange({ max })} />
          </Field>
        </FieldRow>
      )}
      {type === "rating" && (
        <Field label={t("top")} htmlFor={`${id}-top`} className="max-w-[200px]">
          <SelectInput id={`${id}-top`} value={question.max ?? 5} onChange={(event) => onChange({ max: Number(event.target.value) })}>
            {[3, 4, 5, 7, 10].map((top) => (
              <option key={top}>{top}</option>
            ))}
          </SelectInput>
        </Field>
      )}
      {type === "file" && (
        <FieldRow>
          <CheckList label={t("fileKinds")} options={FILE_KINDS.map((kind) => ({ id: kind, label: tKinds(kind) }))} value={question.fileKinds} onChange={(kinds) => onChange({ fileKinds: FILE_KINDS.filter((kind) => kinds.includes(kind)) })} />
          <Field label={t("maxMb")} htmlFor={`${id}-mb`}>
            <SelectInput id={`${id}-mb`} value={question.maxMb} onChange={(event) => onChange({ maxMb: Number(event.target.value) })}>
              {[2, 5, MAX_FILE_MB].map((mb) => (
                <option key={mb}>{mb}</option>
              ))}
            </SelectInput>
          </Field>
        </FieldRow>
      )}

      <details className="group" open={Boolean(say(question.description, "ar") || say(question.placeholder, "ar") || info) || undefined}>
        <summary className="inline-flex min-h-10 cursor-pointer items-center text-[13px] font-semibold text-(--s-link)">{t("help")}</summary>
        <div className="flex flex-col gap-4 pt-2">
          <WordsField label={t("description")} value={question.description} onChange={(description) => onChange({ description })} maxLength={2000} long />
          {(isWritten(type) || isNumeric(type)) && type !== "rating" && <WordsField label={t("placeholder")} value={question.placeholder} onChange={(placeholder) => onChange({ placeholder })} maxLength={150} />}
        </div>
      </details>

      <fieldset className="flex min-w-0 flex-col gap-2.5 border-t border-(--s-line-soft) pt-4">
        <legend className="float-start mb-1 w-full text-(length:--s-fs-md) font-bold text-(--s-text)">{t("showIf")}</legend>
        {known.length === 0 && <p className="text-[13px] text-(--s-subtle)">{t("showIfNone")}</p>}
        {rules.length > 1 && (
          <div className="max-w-[260px]">
            <SelectInput aria-label={t("match")} value={question.showIf!.match} onChange={(event) => onChange({ showIf: { ...question.showIf!, match: event.target.value as "all" | "any" } })}>
              <option value="all">{t("matchAll")}</option>
              <option value="any">{t("matchAny")}</option>
            </SelectInput>
          </div>
        )}
        {rules.map((rule, index) => {
          const about = known.find((other) => other.id === rule.questionId);
          return (
            <div key={index} className="flex flex-wrap items-center gap-2">
              <div className="w-[240px] max-w-full">
                <SelectInput
                  aria-label={t("ruleQuestion", { number: index + 1 })}
                  value={about ? rule.questionId : ""}
                  onChange={(event) => {
                    const next = known.find((other) => other.id === event.target.value)!;
                    setRules(rules.map((other, at) => (at === index ? { ...firstComparison(next), questionId: next.id } : other)));
                  }}
                >
                  {!about && <option value="">{t("pickQuestion")}</option>}
                  {known.map((other) => (
                    <option key={other.id} value={other.id}>
                      {say(other.label, locale) || t("unnamed")}
                    </option>
                  ))}
                </SelectInput>
              </div>
              {about && <ComparisonInput label={say(about.label, locale)} question={about} value={rule} onChange={(value) => setRules(rules.map((other, at) => (at === index ? { ...value, questionId: about.id } : other)))} />}
              <IconButton aria-label={t("removeRule", { number: index + 1 })} onClick={() => setRules(rules.filter((_, at) => at !== index))}>
                <X aria-hidden />
              </IconButton>
            </div>
          );
        })}
        {known.length > 0 && rules.length < 5 && (
          <div>
            <Button variant="mini" size="sm" onClick={() => setRules([...rules, { ...firstComparison(known.at(-1)!), questionId: known.at(-1)!.id }])}>
              <Plus aria-hidden />
              {t("addRule")}
            </Button>
          </div>
        )}
      </fieldset>

      {!info && type !== "file" && (
        <fieldset className="flex min-w-0 flex-col gap-2.5 border-t border-(--s-line-soft) pt-4">
          <legend className="float-start mb-1 w-full text-(length:--s-fs-md) font-bold text-(--s-text)">{t("preferred")}</legend>
          <p className="text-[13px] text-(--s-subtle)">{t("preferredNote")}</p>
          <Toggle label={t("preferredToggle")} checked={question.preferred !== null} onChange={(event) => onChange({ preferred: event.target.checked ? firstComparison(question) : null })} />
          {question.preferred && <ComparisonInput label={t("preferred")} question={question} value={question.preferred} onChange={(preferred) => onChange({ preferred })} />}
        </fieldset>
      )}
    </div>
  );
}
