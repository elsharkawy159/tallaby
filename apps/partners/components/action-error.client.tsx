"use client";

import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Note } from "@/components/ui";

type ActionError = Parameters<ReturnType<typeof useTranslations<"errors">>>[0];

/** Why the server refused, beside the button that asked. */
export function ActionErrorNote({ error }: { error: ActionError | null | undefined }) {
  const t = useTranslations("errors");
  if (!error) return null;
  return (
    <Note role="alert" tone="danger" icon={AlertCircle}>
      {t(error)}
    </Note>
  );
}
