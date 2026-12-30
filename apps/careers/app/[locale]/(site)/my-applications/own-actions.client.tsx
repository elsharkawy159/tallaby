"use client";

import { useTransition } from "react";
import { AlertCircle, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";
import { eraseMyData, leaveApplications, withdraw, type CandidateResult } from "@/actions/candidate";
import { Button, Note } from "@/components/ui";
import { Confirm } from "@/components/ui/confirm.client";
import { useRouter } from "@/i18n/navigation";
import { useServerAction } from "@/lib/use-server-action.client";

const FAILED: CandidateResult = { error: "generic" };

export function LeaveButton() {
  const t = useTranslations("common");
  const [pending, start] = useTransition();
  return (
    <Button variant="outline" size="sm" disabled={pending} onClick={() => start(() => leaveApplications())}>
      <LogOut aria-hidden className="rtl:-scale-x-100" />
      {t("signOut")}
    </Button>
  );
}

function Problem({ error }: { error: CandidateResult["error"] | undefined }) {
  const t = useTranslations("own.errors");
  return error ? (
    <Note role="alert" tone="danger" icon={AlertCircle}>
      {t(error)}
    </Note>
  ) : null;
}

export function EraseButton() {
  const t = useTranslations("own");
  const { pending, result, run } = useServerAction(eraseMyData, FAILED);
  return <Confirm trigger={<Button variant="outline">{t("erase")}</Button>} title={t("eraseAsk")} body={t("eraseAskBody")} action={t("erase")} pending={pending} error={<Problem error={result?.error} />} onConfirm={() => run()} />;
}

export function WithdrawButton({ id }: { id: string }) {
  const t = useTranslations("own");
  const router = useRouter();
  const { pending, result, run } = useServerAction(withdraw, FAILED, ({ error }) => {
    if (!error) router.refresh();
  });
  return <Confirm trigger={<Button variant="outline">{t("withdraw")}</Button>} title={t("withdrawAsk")} body={t("withdrawAskBody")} action={t("withdraw")} pending={pending} error={<Problem error={result?.error} />} onConfirm={() => run(id)} />;
}
