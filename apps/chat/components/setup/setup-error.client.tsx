"use client";

import { AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { FILE_MAX_ROWS } from "@/lib/file-rows.lib";
import { Note } from "@/components/ui";

export type SetupError = Parameters<ReturnType<typeof useTranslations<"setup.errors">>>[0];

/** What went wrong, beside the button that asked. */
export function SetupErrorNote({ error }: { error: SetupError | null | undefined }) {
  const t = useTranslations("setup.errors");
  return error ? (
    <Note role="alert" tone="danger" icon={AlertCircle}>
      {t(error, { max: FILE_MAX_ROWS })}
    </Note>
  ) : null;
}
