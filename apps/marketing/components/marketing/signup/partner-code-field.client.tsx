"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { usePartnerCode, type PartnerCodeField } from "@workspace/ui/hooks/use-partner-code";
import { cn } from "@workspace/ui/lib/utils";
import { FieldLabel, Hint, inputBox, inputEl } from "./signup-fields.client";

type Answer = { saved?: string | null; check?: "known" | "unknown" | "unchecked" };
const askServer = async (query: string): Promise<Answer> => (await fetch(`/api/partner-code${query}`)).json();
const check = async (code: string) => (await askServer(`?code=${encodeURIComponent(code)}`)).check ?? "unchecked";

/** The code field's state for a form on tallaby.com. The saved link's cookie can't be read here, so the server is asked. */
export function useSignupPartnerCode() {
  const [saved, setSaved] = React.useState<string | null>(null);
  React.useEffect(() => {
    askServer("").then(({ saved: code }) => setSaved(code ?? null), () => undefined);
  }, []);
  return usePartnerCode({ saved, check });
}

const textButton = "inline-flex min-h-8 items-center text-sm font-semibold text-ink-brand underline-offset-2 hover:underline";

/** One optional field behind a short line, and under a code that works, the box to be contacted (F-202d). */
export function PartnerCodeFields({ field }: { field: PartnerCodeField }) {
  const t = useTranslations("signup.partner");
  const { value, status, open } = field;
  return (
    <div className="mb-2.5">
      {open ? (
        <>
          <FieldLabel htmlFor="signup-partner">{t("label")}</FieldLabel>
          <div className={cn(inputBox, status === "unknown" ? "border-destructive" : "border-neutral-200 dark:border-line")}>
            <input
              // They pressed the line that opened it.
              autoFocus
              id="signup-partner"
              dir="ltr"
              value={value}
              onChange={(event) => field.onChange(event.target.value)}
              onBlur={field.onBlur}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-invalid={status === "unknown"}
              aria-describedby="signup-partner-hint"
              className={cn(inputEl, "font-latin font-semibold text-ink-900")}
            />
          </div>
          <Hint id="signup-partner-hint" role="status" tone={status === "known" ? "ok" : status === "unknown" ? "bad" : "muted"}>
            {status === "known" || status === "unknown" ? t(status) : null}
          </Hint>
        </>
      ) : (
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-neutral-600 dark:text-ink-700">
          {value ? (
            <>
              <span>{t("saved")}</span>
              <bdi dir="ltr" className="font-latin font-semibold text-ink-900">
                {value}
              </bdi>
              <button type="button" onClick={field.openField} aria-label={t("editLabel")} className={textButton}>
                {t("edit")}
              </button>
            </>
          ) : (
            <button type="button" onClick={field.openField} className={textButton}>
              {t("ask")}
            </button>
          )}
        </p>
      )}
      {field.canContact && <ContactBox checked={field.contact} onChange={field.setContact} />}
    </div>
  );
}

/** Off until they tick it. Also on the page of a partner's invite. */
export function ContactBox({ checked, onChange, className }: { checked: boolean; onChange: (yes: boolean) => void; className?: string }) {
  const t = useTranslations("signup.partner");
  const id = React.useId();
  return (
    <div className={cn("mt-2 flex items-start gap-2.5", className)}>
      <Checkbox id={id} checked={checked} onCheckedChange={(next) => onChange(next === true)} aria-describedby={`${id}-note`} className="mt-0.5 size-5 border-neutral-400 dark:border-ink-500" />
      <div className="min-w-0 text-sm leading-[1.6]">
        <label htmlFor={id} className="cursor-pointer font-semibold text-ink-900">
          {t("contact")}
        </label>
        <p id={`${id}-note`} className="text-[13px] text-pretty text-neutral-600 dark:text-ink-700">
          {t("contactNote")}
        </p>
      </div>
    </div>
  );
}
