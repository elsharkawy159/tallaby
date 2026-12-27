"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { AlertCircle, Loader2, MailCheck, Send, UserX } from "lucide-react";
import { CheckRow, Field, Note, SellerButton, TextInput } from "@/components/seller-ui";
import {
  ACCOUNT_DELETION_CONTACT_EMAIL,
  ACCOUNT_DELETION_DAYS,
  DELETION_CODE_MINUTES,
  type ConfirmError,
  type SendCodeError,
} from "./delete-account.dto";
import { confirmAccountDeletion, sendAccountDeletionCode } from "./delete-account.server";

/** Send code → type it and tick "I understand" → Delete my account (the action signs out and opens the login page). */
export function DeleteAccountForm() {
  const t = useTranslations("deleteAccount");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [error, setError] = useState<SendCodeError | ConfirmError | null>(null);
  const [sending, startSending] = useTransition();
  const [deleting, startDeleting] = useTransition();
  const busy = sending || deleting;

  const send = () => {
    setError(null);
    startSending(async () => {
      const result = await sendAccountDeletionCode();
      if (result.success) {
        setSentTo(result.email);
        setCode("");
      } else {
        setError(result.error);
      }
    });
  };

  const confirm = () => {
    setError(null);
    startDeleting(async () => {
      // Redirects on success; only an error comes back.
      const result = await confirmAccountDeletion({ code, understood });
      if (result && !result.success) setError(result.error);
    });
  };

  const ready = /^\d{6}$/.test(code.trim()) && understood;

  return (
    <div className="flex flex-col gap-3.5">
      {sentTo ? (
        <>
          <Note tone="info" icon={MailCheck}>
            {t("codeSent", { email: sentTo, minutes: DELETION_CODE_MINUTES })}
          </Note>
          <Field label={t("codeLabel")} htmlFor="delete-account-code">
            <TextInput
              id="delete-account-code"
              dir="ltr"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              disabled={busy}
              className="max-w-[200px] text-center font-montserrat tracking-[6px]"
            />
          </Field>
          <CheckRow
            label={t("understood", { days: ACCOUNT_DELETION_DAYS })}
            checked={understood}
            onChange={(event) => setUnderstood(event.target.checked)}
            disabled={busy}
          />
        </>
      ) : null}

      {error && (
        <div role="alert">
          <Note tone="danger" icon={AlertCircle}>
            {t(`errors.${error}`, { email: ACCOUNT_DELETION_CONTACT_EMAIL })}
          </Note>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        {sentTo ? (
          <>
            <SellerButton variant="danger" onClick={confirm} disabled={!ready || busy}>
              {deleting ? <Loader2 className="animate-spin" aria-hidden /> : <UserX aria-hidden />}
              {t("submit")}
            </SellerButton>
            <SellerButton variant="mini" size="sm" onClick={send} disabled={busy}>
              {sending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
              {t("resendCode")}
            </SellerButton>
          </>
        ) : (
          <SellerButton variant="danger" onClick={send} disabled={busy}>
            {sending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
            {t("sendCode")}
          </SellerButton>
        )}
      </div>
    </div>
  );
}
