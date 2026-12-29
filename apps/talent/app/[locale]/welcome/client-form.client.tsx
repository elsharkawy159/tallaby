"use client";

import { useTranslations } from "next-intl";
import { startHiring } from "@/actions/hiring";
import { ClientNameForm } from "@/components/client-name-form.client";

export function ClientForm() {
  return <ClientNameForm action={startHiring} submit={useTranslations("welcome")("submit")} />;
}
