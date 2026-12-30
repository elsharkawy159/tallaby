"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { openWithCode, sendCode, type CandidateResult } from "@/actions/candidate";
import { Button, Field, Note, TextInput } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

const FAILED: CandidateResult = { error: "generic" };

/** Two steps: the email, then the code that came to it. */
export function CodeForm() {
  const t = useTranslations("own");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [codeStep, setCodeStep] = useState(false);
  const send = useServerAction(sendCode, FAILED, ({ error }, to) => {
    if (error) return;
    setEmail(to.trim());
    setCodeStep(true);
  });
  const open = useServerAction(openWithCode, FAILED, ({ error }) => {
    if (!error) router.refresh();
  });
  const error = (codeStep ? open.result?.error : null) ?? send.result?.error;
  const problem = error && (
    <Note role="alert" tone="danger" icon={AlertCircle}>
      {t(`errors.${error}`)}
    </Note>
  );

  if (!codeStep)
    return (
      <form method="post" onSubmit={onSubmitFields((field) => send.run(field("email")))} className="flex flex-col gap-4">
        <Field label={t("email")} htmlFor="own-email">
          <TextInput id="own-email" name="email" type="email" autoComplete="email" dir="ltr" required defaultValue={email} className="rtl:text-right" />
        </Field>
        {problem}
        <Button type="submit" size="wide" disabled={send.pending}>
          {t("sendCode")}
        </Button>
      </form>
    );
  return (
    <form method="post" onSubmit={onSubmitFields((field) => open.run({ email, code: field("code") }))} className="flex flex-col gap-4">
      <Note role="status" tone="success" icon={CheckCircle2}>
        {t.rich("codeSent", { email: () => <bdi className="font-semibold">{email}</bdi> })}
      </Note>
      <Field label={t("code")} htmlFor="own-code">
        <TextInput id="own-code" name="code" inputMode="numeric" autoComplete="one-time-code" dir="ltr" required autoFocus maxLength={10} className="h-14 text-center text-2xl font-bold tracking-[0.35em]" />
      </Field>
      {problem}
      <Button type="submit" size="wide" disabled={open.pending || (open.result !== null && !open.result.error)}>
        {t("open")}
      </Button>
      <div className="flex justify-between gap-2">
        <Button variant="mini" size="sm" onClick={() => setCodeStep(false)}>
          {t("otherEmail")}
        </Button>
        <Button variant="mini" size="sm" disabled={send.pending} onClick={() => (open.reset(), send.run(email))}>
          {t("sendAgain")}
        </Button>
      </div>
    </form>
  );
}
