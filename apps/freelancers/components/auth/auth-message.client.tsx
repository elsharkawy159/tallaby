"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { AuthError } from "@/lib/auth/auth.lib";
import { Note } from "@/components/ui";

/** The server's answer, beside the button that asked. */
export function AuthErrorNote({ error }: { error: AuthError | null | undefined }) {
  const t = useTranslations("auth.errors");
  if (!error) return null;
  return (
    <Note role="alert" tone="danger" icon={AlertCircle}>
      {t(error)}
    </Note>
  );
}

export function AuthDone({ children }: { children: React.ReactNode }) {
  return (
    <Note role="status" tone="success" icon={CheckCircle2}>
      {children}
    </Note>
  );
}
