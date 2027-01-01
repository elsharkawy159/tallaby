"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Clock3 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { DAYS_BETWEEN_PARTNER_INVITES, INVITE_NAME_MAX, type InviteLocale } from "@workspace/lib/sales/invites";
import { DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import type { InviteAnswer, InviteError } from "@/actions/invites";
import { Button, Field, invalidProps, Note, SelectInput, TextInput } from "@/components/ui";
import type { useFields } from "@/lib/use-fields.client";
import { useRouter } from "@/i18n/navigation";
import { FIELD_ERRORS, STALE_ERRORS } from "./invite.lib";

export type Fields = ReturnType<typeof useFields>;
export type Words = ReturnType<typeof useTranslations<"team.invites.errors">>;

/** After this long without an answer a window can be closed again. */
const SLOW_MS = 10_000;

/** After a yes an action still runs until the page behind the window is fresh: nothing to wait for. */
export const isAwaited = (pending: boolean, result: InviteAnswer | null) => pending && result?.error !== null;

/** Whether an answer has been awaited for too long. `onBusy` hears when a window must stay open: while one is awaited, but not for ever. */
export function useSlow(pending: boolean, onBusy?: (busy: boolean) => void): boolean {
  const [late, setLate] = useState(false);
  const slow = pending && late;
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setLate(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [pending]);
  useEffect(() => onBusy?.(pending && !slow), [pending, slow, onBusy]);
  return slow;
}

/** An open window: it doesn't close while an answer is awaited. When an answer said that the page is old, it asks for the page again as it closes, not before anybody could read why. */
export function useInviteWindow() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const stale = useRef(false);
  const close = () => {
    setOpen(false);
    if (stale.current) router.refresh();
    stale.current = false;
  };
  return { open, busy, setBusy, close, onOpenChange: (next: boolean) => void (busy || (next ? setOpen(true) : close())), onAnswer: ({ error }: InviteAnswer) => void (stale.current ||= error !== null && STALE_ERRORS.includes(error)) };
}

export function SlowNote({ slow }: { slow: boolean }) {
  const t = useTranslations("invite");
  return (
    <div role="status" className="contents">
      {slow && <Note icon={Clock3}>{t("slow")}</Note>}
    </div>
  );
}

/** Keeps the focus while it waits, so a keyboard isn't sent back to the top: the form ignores a second press. */
export function SubmitInvite({ pending }: { pending: boolean }) {
  const t = useTranslations("invite.email");
  return (
    <Button type="submit" aria-disabled={pending || undefined} aria-busy={pending} className={`self-start ${SUBMIT}`}>
      {t(pending ? "sending" : "send")}
    </Button>
  );
}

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

/** `inNote`: a note's name may not hold a phone number either. */
export function NameField({ fields: { id, isWrong }, initial, inNote }: { fields: Fields; initial?: string; inNote?: boolean }) {
  const t = useTranslations("invite");
  const error = isWrong("merchantName") && t(inNote ? "whatsapp.nameWrong" : "nameWrong", { max: INVITE_NAME_MAX });
  return (
    <Field label={t("name")} hint={t("optional")} htmlFor={id("merchantName")} error={error}>
      <TextInput id={id("merchantName")} name="merchantName" defaultValue={initial} autoComplete="off" {...invalidProps(id("merchantName"), error)} />
    </Field>
  );
}

/** `refused` is what the server said about this address: the field takes the focus, as on a phone it is far above the button. `focused`: the form came back in place of the button that was pressed. `fixed`: why this address can't be changed here. */
export function EmailField({ fields: { id, isWrong }, initial, refused, focused, fixed }: { fields: Fields; initial?: string; refused?: string | false | null; focused?: boolean; fixed?: string }) {
  const t = useTranslations("invite.email");
  const error = isWrong("email") ? t("addressWrong") : refused;
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!refused) return;
    input.current?.focus({ preventScroll: true });
    input.current?.scrollIntoView({ block: "center" });
  }, [refused]);
  return (
    <Field label={t("address")} note={fixed} htmlFor={id("email")} error={error}>
      <TextInput ref={input} readOnly={fixed !== undefined} id={id("email")} name="email" type="email" autoFocus={focused} dir="ltr" inputMode="email" autoComplete="off" maxLength={254} defaultValue={initial} className="text-start read-only:bg-(--s-tint)" {...invalidProps(id("email"), error)} />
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
