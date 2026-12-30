"use client";

import { useId, useState } from "react";
import { cn } from "@workspace/ui/lib/utils";
import { readNumber, type Words } from "@workspace/lib/careers";
import { useTranslations } from "next-intl";
import { Field, TextArea, TextInput } from "./fields";

/** A number as people type it, "3,500" and "٣٥٠٠" too. It reports null while it is empty or isn't one. */
export function NumberInput({ value, onValue, className, ...props }: Omit<React.ComponentProps<"input">, "value" | "onChange"> & { value: number | null; onValue: (value: number | null) => void }) {
  const [text, setText] = useState(value === null ? "" : String(value));
  const [reported, setReported] = useState(value);
  // Changed from outside, not by typing here.
  if (value !== reported) {
    setReported(value);
    setText(value === null ? "" : String(value));
  }
  const wrong = text.trim() !== "" && readNumber(text) === null;
  return (
    <TextInput
      {...props}
      inputMode="decimal"
      dir="ltr"
      value={text}
      aria-invalid={wrong || undefined}
      onChange={(event) => {
        const next = readNumber(event.target.value);
        setText(event.target.value);
        setReported(next);
        onValue(next);
      }}
      className={cn("rtl:text-right", className)}
    />
  );
}

/** The same words in both languages. One is enough: people then see that one. */
export function WordsField({ label, value, onChange, long = false, maxLength, note, required = false }: { label: string; value: Words; onChange: (value: Words) => void; long?: boolean; maxLength: number; note?: string; required?: boolean }) {
  const t = useTranslations("team.words");
  const id = useId();
  const Input = long ? TextArea : TextInput;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-(length:--s-fs-md) font-bold text-(--s-text)">
        {label}
        {required && (
          <span aria-hidden className="text-destructive">
            {" *"}
          </span>
        )}
      </legend>
      <div className="grid grid-cols-2 gap-2 max-[720px]:grid-cols-1">
        {(["ar", "en"] as const).map((language) => (
          <Input key={language} id={`${id}${language}`} aria-label={`${label} · ${t(language)}`} placeholder={t(language)} dir={language === "ar" ? "rtl" : "ltr"} lang={language} maxLength={maxLength} value={value[language]} onChange={(event: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onChange({ ...value, [language]: event.target.value })} className={long ? "min-h-20" : undefined} />
        ))}
      </div>
      {note && <p className="mt-1.5 text-xs text-(--s-subtle)">{note}</p>}
    </fieldset>
  );
}

/** A moment, in the time of this computer. */
export function MomentInput({ label, value, onValue, note, id }: { label: string; value: string | null; onValue: (value: string | null) => void; note?: string; id: string }) {
  const local = value ? new Date(Date.parse(value) - new Date(value).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "";
  return (
    <Field label={label} htmlFor={id} note={note}>
      <TextInput
        id={id}
        type="datetime-local"
        value={local}
        onChange={(event) => {
          const time = new Date(event.target.value);
          onValue(Number.isNaN(time.getTime()) ? null : time.toISOString());
        }}
      />
    </Field>
  );
}

/** Pick any number of these. Each picked one shows a checkmark. */
export function CheckList({ label, options, value, onChange }: { label: string; options: readonly { id: string; label: string }[]; value: readonly string[]; onChange: (value: string[]) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-(length:--s-fs-md) font-bold text-(--s-text)">{label}</legend>
      <div className="flex flex-wrap gap-x-5">
        {options.map((option) => (
          <label key={option.id} className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-[13px] text-(--s-text)">
            <input type="checkbox" checked={value.includes(option.id)} onChange={(event) => onChange(event.target.checked ? [...value, option.id] : value.filter((id) => id !== option.id))} className="size-[17px] accent-(--s-primary)" />
            <bdi>{option.label}</bdi>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
