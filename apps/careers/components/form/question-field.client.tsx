"use client";

import { useId, useState } from "react";
import { Check, FileText, LoaderCircle, Upload, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { acceptOf, isWritten, OTHER_OPTION, ratingTop, say, type AnswerProblem, type Question, type RawAnswer } from "@workspace/lib/careers";
import { fieldClass, SelectInput, TextArea, TextInput } from "@/components/ui";
import { formatNumber } from "@/lib/i18n/format.lib";

/* One question of an application form, for the applicant and for the builder's preview. */

export type UploadProblem = "empty" | "too_big" | "wrong_type" | "closed" | "failed" | "rate_limited";
export type Upload = (question: Question, file: File) => Promise<{ id: string; secret: string; name: string } | { problem: UploadProblem }>;

type Props = { question: Question; raw: RawAnswer | undefined; problem?: AnswerProblem | undefined; onChange: (raw: RawAnswer | undefined) => void; upload: Upload; onUploading: (busy: boolean) => void };

const PILL =
  "relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 py-2 text-sm text-(--s-text) transition-colors duration-150 hover:border-(--s-outline-hover) has-checked:border-(--s-primary) has-checked:bg-primary-soft has-checked:font-semibold has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-(--s-focus)";

/** A choice that shows a checkmark once it is picked. */
function Choice({ type, name, checked, onChange, children }: { type: "radio" | "checkbox"; name: string; checked: boolean; onChange: (checked: boolean) => void; children: React.ReactNode }) {
  return (
    <label className={PILL}>
      <input type={type} name={name} checked={checked} onChange={(event) => onChange(event.target.checked)} className="peer absolute size-px opacity-0" />
      <span aria-hidden className={cn("grid size-[18px] shrink-0 place-items-center border-[1.5px] border-(--s-field-strong) text-transparent peer-checked:border-(--s-primary) peer-checked:bg-(--s-primary) peer-checked:text-primary-foreground [&_svg]:size-3", type === "radio" ? "rounded-full" : "rounded-[5px]")}>
        <Check strokeWidth={3} />
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </label>
  );
}

const GROUPED = ["single_choice", "multiple_choice", "yes_no", "rating"];

export function QuestionField({ question, raw, problem, onChange, upload, onUploading }: Props) {
  const t = useTranslations("apply");
  const locale = useLocale();
  const id = useId();
  const { type } = question;
  const label = say(question.label, locale);
  const description = say(question.description, locale);
  if (type === "info")
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <h3 dir="auto" className="text-[15px] font-bold text-(--s-ink)">
            {label}
          </h3>
        )}
        {description && (
          <p dir="auto" className="text-sm leading-[1.8] whitespace-pre-line text-(--s-muted)">
            {description}
          </p>
        )}
      </div>
    );

  const text = raw?.text ?? "";
  const picked = raw?.options ?? [];
  const write = (value: string) => onChange(value ? { text: value } : undefined);
  const pick = (options: string[]) => onChange(options.length > 0 ? { options, ...(options.includes(OTHER_OPTION) && { text }) } : undefined);
  const limits = question.type === "rating" ? { min: 1, max: ratingTop(question) } : question;
  const control = {
    id,
    "aria-required": question.required || undefined,
    "aria-invalid": problem ? true : undefined,
    "aria-describedby": [description && `${id}-about`, problem && `${id}-error`].filter(Boolean).join(" ") || undefined,
  };
  const placeholder = say(question.placeholder, locale) || undefined;
  const choices = [...question.options.map((option) => ({ id: option.id, label: say(option.label, locale) })), ...(question.allowOther ? [{ id: OTHER_OPTION, label: t("other") }] : [])];

  const input = () => {
    switch (type) {
      case "long_text":
        return <TextArea {...control} dir="auto" value={text} placeholder={placeholder} maxLength={question.max ?? 5000} onChange={(event) => write(event.target.value)} />;
      case "date":
        return <TextInput {...control} type="date" value={text} onChange={(event) => write(event.target.value)} className="max-w-[240px]" />;
      case "number":
      case "salary":
        return <TextInput {...control} inputMode="decimal" dir="ltr" value={text} placeholder={placeholder} maxLength={20} onChange={(event) => write(event.target.value)} className="max-w-[240px] rtl:text-right" />;
      case "dropdown":
        return (
          <SelectInput {...control} value={picked[0] ?? ""} onChange={(event) => pick(event.target.value ? [event.target.value] : [])}>
            <option value="">{t("choose")}</option>
            {choices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.label}
              </option>
            ))}
          </SelectInput>
        );
      case "single_choice":
      case "multiple_choice": {
        const many = type === "multiple_choice";
        return (
          <div className="flex flex-wrap gap-2">
            {choices.map((choice) => (
              <Choice key={choice.id} type={many ? "checkbox" : "radio"} name={id} checked={picked.includes(choice.id)} onChange={(on) => pick(many ? (on ? [...picked, choice.id] : picked.filter((other) => other !== choice.id)) : [choice.id])}>
                <bdi>{choice.label}</bdi>
              </Choice>
            ))}
          </div>
        );
      }
      case "yes_no":
        return (
          <div className="flex gap-2">
            {[true, false].map((yes) => (
              <Choice key={String(yes)} type="radio" name={id} checked={raw?.yes === yes} onChange={() => onChange({ yes })}>
                {t(yes ? "yes" : "no")}
              </Choice>
            ))}
          </div>
        );
      case "rating":
        return (
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: ratingTop(question) }, (_, index) => String(index + 1)).map((value) => (
              <Choice key={value} type="radio" name={id} checked={text === value} onChange={() => write(value)}>
                {value}
              </Choice>
            ))}
          </div>
        );
      case "file":
        return <FileInput control={control} question={question} raw={raw} onChange={onChange} upload={upload} onUploading={onUploading} />;
      default:
        return (
          <TextInput
            {...control}
            type={type === "email" ? "email" : type === "phone" ? "tel" : "text"}
            inputMode={type === "url" ? "url" : undefined}
            dir={type === "short_text" ? "auto" : "ltr"}
            value={text}
            placeholder={placeholder}
            maxLength={question.max && isWritten(type) ? question.max : 500}
            onChange={(event) => write(event.target.value)}
            className={type === "short_text" ? undefined : "rtl:text-right"}
          />
        );
    }
  };

  const title = (
    <>
      <bdi>{label}</bdi>
      {question.required ? (
        <span aria-hidden className="text-destructive">
          {" *"}
        </span>
      ) : (
        <span className="ms-2 text-xs font-medium text-(--s-faint)">{t("optional")}</span>
      )}
    </>
  );
  const about = description && (
    <p id={`${id}-about`} dir="auto" className="text-[13px] leading-[1.7] whitespace-pre-line text-(--s-subtle)">
      {description}
    </p>
  );
  const TITLE = "text-(length:--s-fs-md) font-bold text-(--s-text)";
  const end = (
    <>
      {picked.includes(OTHER_OPTION) && <input value={text} maxLength={300} dir="auto" aria-label={t("otherText")} placeholder={t("otherText")} onChange={(event) => onChange({ options: picked, text: event.target.value })} className={fieldClass} />}
      {problem && (
        <p id={`${id}-error`} className="text-xs font-semibold text-destructive">
          {t(`problems.${problem}`, { min: formatNumber(limits.min ?? 0, locale), max: formatNumber(limits.max ?? 0, locale) })}
        </p>
      )}
    </>
  );

  if (type === "checkbox")
    return (
      <div data-question={question.id} className="flex flex-col items-start gap-2">
        {about}
        <Choice type="checkbox" name={id} checked={raw?.yes === true} onChange={(yes) => onChange(yes ? { yes } : undefined)}>
          {title}
        </Choice>
        {end}
      </div>
    );
  if (GROUPED.includes(type))
    return (
      <fieldset data-question={question.id} aria-describedby={control["aria-describedby"]} className="flex min-w-0 flex-col gap-2">
        <legend className={cn(TITLE, "mb-2")}>{title}</legend>
        {about}
        {input()}
        {end}
      </fieldset>
    );
  return (
    <div data-question={question.id} className="flex min-w-0 flex-col gap-2">
      <label htmlFor={id} className={TITLE}>
        {title}
      </label>
      {about}
      {input()}
      {end}
    </div>
  );
}

function FileInput({ control, question, raw, onChange, upload, onUploading }: Omit<Props, "problem"> & { control: { id: string } }) {
  const t = useTranslations("apply");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<UploadProblem | null>(null);
  const choose = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setFailed(null);
    if (file.size > question.maxMb * 1024 * 1024) return setFailed("too_big");
    setBusy(true);
    onUploading(true);
    try {
      const result = await upload(question, file);
      if ("problem" in result) setFailed(result.problem);
      else onChange({ file: { id: result.id, secret: result.secret, name: result.name } });
    } catch {
      setFailed("failed");
    } finally {
      setBusy(false);
      onUploading(false);
    }
  };
  if (raw?.file)
    return (
      <div className="flex min-h-12 items-center gap-2.5 rounded-(--s-r-field) border-[1.5px] border-(--s-field) bg-(--s-surface) ps-3.5 pe-1 text-sm">
        <FileText aria-hidden className="size-[18px] shrink-0 text-(--s-link)" />
        <bdi className="min-w-0 flex-1 truncate font-semibold text-(--s-ink)">{raw.file.name}</bdi>
        <button type="button" onClick={() => onChange(undefined)} aria-label={t("removeFile", { name: raw.file.name })} className="grid size-10 cursor-pointer place-items-center rounded-full text-(--s-subtle) hover:bg-(--s-hover) hover:text-(--s-ink)">
          <X aria-hidden className="size-4" />
        </button>
      </div>
    );
  return (
    <>
      <label className="relative flex min-h-[76px] cursor-pointer items-center justify-center gap-3 rounded-(--s-r-field) border-[1.5px] border-dashed border-(--s-field-strong) bg-(--s-surface) px-4 py-3 text-sm text-(--s-muted) transition-colors duration-150 hover:border-(--s-outline-hover) has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-(--s-focus) has-disabled:cursor-progress">
        <input {...control} type="file" accept={acceptOf(question.fileKinds)} disabled={busy} onChange={choose} className="absolute size-px opacity-0" />
        {busy ? <LoaderCircle aria-hidden className="size-5 animate-spin" /> : <Upload aria-hidden className="size-5 text-(--s-link)" />}
        <span role="status">
          <b className="font-semibold text-(--s-ink)">{busy ? t("uploading") : t("chooseFile")}</b>
          <span className="block text-xs">{t("fileRules", { kinds: question.fileKinds.map((kind) => t(`kinds.${kind}`)).join(t("comma")), mb: question.maxMb })}</span>
        </span>
      </label>
      {failed && (
        <p role="alert" className="text-xs font-semibold text-destructive">
          {t(`upload.${failed}`, { mb: question.maxMb })}
        </p>
      )}
    </>
  );
}
