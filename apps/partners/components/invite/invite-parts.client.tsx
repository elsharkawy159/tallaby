"use client";

import { useEffect, useRef } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { DAYS_BETWEEN_PARTNER_INVITES, INVITE_NAME_MAX, type InviteLocale } from "@workspace/lib/sales/invites";
import { DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import type { InviteError } from "@/actions/invites";
import { Button, Field, invalidProps, Note, SelectInput, TextInput } from "@/components/ui";
import type { useFields } from "@/lib/use-fields.client";
import { FIELD_ERRORS } from "./invite.lib";

export type Fields = ReturnType<typeof useFields>;
export type Words = ReturnType<typeof useTranslations<"team.invites.errors">>;

/** The words of a refusal: the team's own first, then those of every invite, then the site's. */
export function useInviteError(team?: Words) {
  const [t, tErrors] = [useTranslations("invite.errors"), useTranslations("errors")];
  return (code: InviteError): string => {
    const words = [team, t as Words, tErrors as Words].find((some) => some?.has(code as never));
    // Only one of them names the days, and which one isn't known here.
    return words ? words(code as never, { days: DAYS_BETWEEN_PARTNER_INVITES } as never) : tErrors("generic");
  };
}

/** A refusal beside the button, unless it is said at the address. */
export function InviteErrorNote({ error, say }: { error: InviteError | null | undefined; say: (code: InviteError) => string }) {
  if (!error || FIELD_ERRORS.includes(error)) return null;
  return (
    <Note role="alert" tone="danger" icon={AlertCircle}>
      {say(error)}
    </Note>
  );
}

export function NameField({ fields: { id, isWrong }, initial, note }: { fields: Fields; initial?: string; note?: string }) {
  const t = useTranslations("invite");
  const error = isWrong("merchantName") && t("nameWrong", { max: INVITE_NAME_MAX });
  return (
    <Field label={t("name")} hint={t("optional")} note={note} htmlFor={id("merchantName")} error={error}>
      <TextInput id={id("merchantName")} name="merchantName" defaultValue={initial} autoComplete="off" {...invalidProps(id("merchantName"), error)} />
    </Field>
  );
}

/** `refused` is what the server said about this address. `focused`: the form came back in place of the button that was pressed. */
export function EmailField({ fields: { id, isWrong }, initial, refused, focused }: { fields: Fields; initial?: string; refused?: string | false | null; focused?: boolean }) {
  const t = useTranslations("invite.email");
  const error = isWrong("email") ? t("addressWrong") : refused;
  return (
    <Field label={t("address")} htmlFor={id("email")} error={error}>
      <TextInput id={id("email")} name="email" type="email" autoFocus={focused} dir="ltr" inputMode="email" autoComplete="off" maxLength={254} defaultValue={initial} className="text-start" {...invalidProps(id("email"), error)} />
    </Field>
  );
}

/** The language the merchant reads: the page's own until somebody picks. */
export function LocaleField({ fields: { id }, initial, onPick }: { fields: Fields; initial?: InviteLocale; onPick?: (locale: InviteLocale) => void }) {
  const t = useTranslations("invite");
  const locale = useLocale();
  return (
    <Field label={t("email.locale")} htmlFor={id("locale")}>
      <SelectInput id={id("locale")} name="locale" defaultValue={initial ?? locale} onChange={(event) => onPick?.(event.target.value as InviteLocale)}>
        {(["ar", "en"] as const).map((option) => (
          <option key={option} value={option}>
            {t(`locales.${option}`)}
          </option>
        ))}
      </SelectInput>
    </Field>
  );
}

/** What happened, in place of the form. It takes the focus, which was on a button that is gone. */
export function InviteDone({ tone = "success", message, children }: { tone?: "success" | "danger" | "default"; message: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} tabIndex={-1} className="flex flex-col gap-4 outline-none">
      <Note role="status" tone={tone} icon={tone === "danger" ? AlertCircle : tone === "success" ? CheckCircle2 : undefined}>
        {message}
      </Note>
      <div className="flex flex-wrap gap-2 max-[600px]:[&>*]:flex-1">{children}</div>
    </div>
  );
}

export function AnotherButton({ onClick }: { onClick: () => void }) {
  const t = useTranslations("invite");
  return (
    <Button variant="outline" onClick={onClick}>
      {t("another")}
    </Button>
  );
}

export function WindowTitle({ title, body }: { title: string; body: string }) {
  return (
    <DialogHeader className="pe-6 text-start">
      <DialogTitle className="text-(length:--s-fs-head) leading-normal font-bold text-(--s-ink)">{title}</DialogTitle>
      <DialogDescription className="text-[13px] leading-[1.7]">{body}</DialogDescription>
    </DialogHeader>
  );
}

export const SUBMIT = "max-[600px]:w-full";
