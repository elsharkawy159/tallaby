"use client";

import { useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

import { Form } from "@workspace/ui/components/form";

import { updatePassword } from "@/actions/auth";
import { useRouter } from "@/i18n/navigation";
import { Note, SellerButton } from "@/components/seller-ui";
import { AuthShell } from "../login/auth-shell.client";
import { AuthField } from "../login/auth-field.client";
import { AuthHeading, PRIMARY_BUTTON } from "../login/auth-ui";

/** The "set a new password" step of the reset email. The success toast on /login is shown only after this saved. */
export function ResetPasswordForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      z
        .object({
          password: z.string().min(8, t("errors.passwordTooShort")).max(128, t("errors.passwordTooShort")),
          confirmPassword: z.string(),
        })
        .refine((data) => data.password === data.confirmPassword, {
          message: t("newPassword.mismatch"),
          path: ["confirmPassword"],
        }),
    [t],
  );
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: "", confirmPassword: "" } });

  const onSubmit = (data: Values) => {
    setFormError(null);
    startTransition(async () => {
      const result = await updatePassword(data.password);
      if (result.error) {
        setFormError(result.error);
        return;
      }
      router.push("/login?reset=true");
    });
  };

  return (
    <AuthShell>
      <AuthHeading title={t("newPassword.title")} subtitle={t("newPassword.description")} />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-3.5" noValidate>
          <AuthField
            form={form}
            name="password"
            label={t("newPassword.password")}
            type="password"
            placeholder={t("passwordPlaceholder")}
            autoComplete="new-password"
            disabled={isPending}
            autoFocus
            meter
          />
          <AuthField
            form={form}
            name="confirmPassword"
            label={t("newPassword.confirm")}
            type="password"
            placeholder={t("passwordPlaceholder")}
            autoComplete="new-password"
            disabled={isPending}
          />
          {formError && (
            <div role="alert">
              <Note tone="danger" icon={AlertCircle}>
                {formError}
              </Note>
            </div>
          )}
          <SellerButton type="submit" className={PRIMARY_BUTTON} disabled={isPending}>
            {isPending && <Loader2 className="size-[18px] animate-spin" />}
            {t("newPassword.submit")}
          </SellerButton>
        </form>
      </Form>
    </AuthShell>
  );
}
