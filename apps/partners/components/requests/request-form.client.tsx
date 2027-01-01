"use client";

import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { REQUEST_MERCHANT_MAX, REQUEST_REASON_MAX, REQUESTS_A_DAY, requestSchema } from "@workspace/lib/sales";
import { requestMerchant, type RequestAnswer, type RequestError } from "@/actions/requests";
import { InviteDone } from "@/components/invite/invite-parts.client";
import { AREA } from "@/components/leads/lead-fields.client";
import { Button, Field, invalidProps, Note, TextInput } from "@/components/ui";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

/** An employee asks an admin for a merchant. Nothing here says whether the merchant was found. */
export function RequestForm() {
  const t = useTranslations("team.requests");
  const tErrors = useTranslations("errors");
  const { id, isWrong, accepts, onInput } = useFields();
  const [isFirst, setFirst] = useState(true);
  const { pending, result, run, reset } = useServerAction(requestMerchant, { error: "generic" } as RequestAnswer);
  if (result?.error === null) {
    return (
      <InviteDone message={t("done")}>
        <Button
          variant="outline"
          onClick={() => {
            setFirst(false);
            reset();
          }}
        >
          {t("another")}
        </Button>
      </InviteDone>
    );
  }
  const say = (code: RequestError) => (t.has(`errors.${code}` as never) ? t(`errors.${code}` as never, { count: REQUESTS_A_DAY } as never) : tErrors.has(code as never) ? tErrors(code as never) : tErrors("generic"));
  const wrong = { merchant: isWrong("merchant") && t("wrong.merchant", { max: REQUEST_MERCHANT_MAX }), reason: isWrong("reason") && t("wrong.reason", { max: REQUEST_REASON_MAX }) };

  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-4"
      onInput={onInput}
      onSubmit={onSubmitFields((field, form) => {
        if (pending) return;
        const input = { merchant: field("merchant"), reason: field("reason") };
        if (accepts(requestSchema, input, form)) run(input);
      })}
    >
      <Field label={t("merchant")} note={t("merchantNote")} htmlFor={id("merchant")} error={wrong.merchant}>
        <TextInput id={id("merchant")} name="merchant" dir="auto" autoFocus={!isFirst} autoComplete="off" className="text-start" {...invalidProps(id("merchant"), wrong.merchant)} />
      </Field>
      <Field label={t("reason")} note={t("reasonNote")} htmlFor={id("reason")} error={wrong.reason}>
        <textarea id={id("reason")} name="reason" rows={3} dir="auto" autoComplete="off" className={`${AREA} text-start`} {...invalidProps(id("reason"), wrong.reason)} />
      </Field>
      {!pending && result?.error && (
        <Note role="alert" tone="danger" icon={AlertCircle}>
          {say(result.error)}
        </Note>
      )}
      <Button type="submit" aria-disabled={pending || undefined} aria-busy={pending} className="self-start max-[600px]:w-full">
        {t(pending ? "sending" : "send")}
      </Button>
    </form>
  );
}
