"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { saveClientName } from "@/actions/hiring";
import { ClientNameForm } from "@/components/client-name-form.client";

export function ClientName({ name }: { name: string }) {
  const t = useTranslations("common");
  return <ClientNameForm name={name} action={saveClientName} submit={t("save")} variant="outline" onSaved={() => toast.success(t("saved"))} />;
}
