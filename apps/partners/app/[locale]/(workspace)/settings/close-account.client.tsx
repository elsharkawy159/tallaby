"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog";
import type { PartnerClosing } from "@workspace/lib/partners/server";
import { closeAccount, sendCloseCode } from "@/actions/close";
import { ActionErrorNote } from "@/components/action-error.client";
import { AuthDone } from "@/components/auth/auth-message.client";
import { Button, Field, TextInput } from "@/components/ui";
import { formatEgp } from "@/lib/i18n/format.lib";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

/** First what closing costs, then a code from their email: it can't be undone here. */
export function CloseAccount({ closing, minutes }: { closing: PartnerClosing; minutes: number }) {
  const t = useTranslations("settings.close");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const { id } = useFields();
  const [open, setOpen] = useState(false);
  // The amounts as the server last read them. Closing sends them back, and goes on only while they still hold.
  const [{ lost, open: requested }, setAmounts] = useState({ lost: closing.lost, open: closing.open });
  // "typing": they have a code from before the page was loaded again.
  const [step, setStep] = useState<"warning" | "typing" | "sent">("warning");
  const hasCode = step !== "warning";
  const closingNow = useServerAction(closeAccount, { error: "generic" }, (answer) => {
    if ("lost" in answer) setAmounts(answer);
  });
  const sending = useServerAction(sendCloseCode, { error: "generic" }, (answer) => {
    if (answer.error !== null) return;
    setAmounts(answer);
    setStep("sent");
  });
  const pending = sending.pending || closingNow.pending;
  const error = sending.result?.error ?? closingNow.result?.error;

  const warnings = [
    lost > 0 ? t("lost", { amount: formatEgp(lost, locale) }) : t(requested > 0 ? "lostNoneOpen" : "lostNone"),
    requested > 0 && t("open", { amount: formatEgp(requested, locale) }),
    t("link"),
    closing.hasStore && t("store"),
    t("back"),
  ].filter((line) => line !== false);

  const send = () => {
    closingNow.reset();
    sending.run();
  };

  return (
    <div>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (pending) return;
          setOpen(next);
          sending.reset();
          closingNow.reset();
        }}
      >
        <DialogTrigger asChild>
          <Button variant="outline" className="border-destructive/40 text-destructive hover:border-destructive">
            {t("start")}
          </Button>
        </DialogTrigger>
        <DialogContent closeLabel={tCommon("close")} className="sm:max-w-[460px]">
          <form
            method="post"
            noValidate
            className="flex flex-col gap-4"
            onSubmit={onSubmitFields((field) => {
              if (!hasCode) return send();
              sending.reset();
              closingNow.run(field("code"), { lost, open: requested });
            })}
          >
            <DialogHeader className="pe-6 text-start">
              <DialogTitle className="text-(length:--s-fs-head) leading-normal font-bold text-(--s-ink)">{t("confirmTitle")}</DialogTitle>
              <DialogDescription className="text-[13px] leading-[1.7]">{t("before")}</DialogDescription>
            </DialogHeader>
            <ul className="m-0 flex list-disc flex-col gap-1.5 ps-5 text-[13px] leading-[1.7] text-pretty text-(--s-body) [&>:first-child]:font-bold">
              {warnings.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {!hasCode && (
              <button type="button" disabled={pending} className="inline-flex min-h-10 cursor-pointer items-center self-start text-[13px] font-semibold text-(--s-link) hover:underline" onClick={() => setStep("typing")}>
                {t("haveCode")}
              </button>
            )}
            {hasCode && (
              <>
                {step === "sent" && !error && !pending && <AuthDone>{t("sent", { minutes })}</AuthDone>}
                <Field label={t("code")} htmlFor={id("code")}>
                  <TextInput id={id("code")} name="code" autoFocus dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={12} className="text-center text-base tracking-[0.3em]" />
                </Field>
              </>
            )}
            <ActionErrorNote error={pending ? null : error} />
            <DialogFooter className="flex-wrap">
              <Button variant="outline" disabled={pending} onClick={hasCode ? send : () => setOpen(false)}>
                {hasCode ? t("again") : tCommon("cancel")}
              </Button>
              <Button type="submit" variant={hasCode ? "danger" : "solid"} disabled={pending} aria-busy={pending}>
                {t(hasCode ? "submit" : "send")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
