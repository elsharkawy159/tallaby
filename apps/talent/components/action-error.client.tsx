"use client";

import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ActionError } from "@/lib/own-action.types";
import { Note } from "@/components/ui";

/** Why a save didn't happen, beside the button that asked. */
export function ActionErrorNote({ error }: { error: ActionError | null | undefined }) {
  const t = useTranslations("errors");
  if (!error) return null;
  return (
    <Note role="alert" tone="danger" icon={AlertCircle}>
      {t(error)}
    </Note>
  );
}
