"use client";

import { useEffect, useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowRight, Loader2, MailCheck } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { z } from "zod";

import { Form } from "@workspace/ui/components/form";

import { Note, SellerButton } from "@/components/seller-ui";
import { resendConfirmation } from "@/actions/auth";
import { withQuery } from "@/lib/auth/after-signup.lib";
import { createClient } from "@/supabase/client";
import { AuthField } from "../login/auth-field.client";
import { AuthLegal, AuthShell, AuthTabs } from "../login/auth-shell.client";
import {
  AUTH_DIVIDER,
  AUTH_LINK,
  AuthHeading,
  GOOGLE_BUTTON,
  OUTLINE_BUTTON,
  PRIMARY_BUTTON,
} from "../login/auth-ui";
import { signUpWithEmail, startGoogleSignup } from "./signup.server";
import type { SignupErrorKey, SignupResult } from "./signup.dto";
import { SignupProgress } from "./signup-progress.client";

type FormValues = {
  email: string;
  password: string;
  confirmPassword: string;
};

/** Signup, signed out: the account (Google, or email + password). The store comes next (`StoreSetup`). */
export function SignupForm({
  initialError,
  initialSubdomain = "",
  afterSignup = null,
}: {
  initialError: SignupErrorKey | null;
  initialSubdomain?: string;
  /** Where to go once the store exists, when the seller came for it. */
  afterSignup?: string | null;
}) {
  const t = useTranslations("signup");
  const tAuth = useTranslations("auth");
  const router = useRouter();
  // "Sign in" keeps where the seller was going.
  const loginHref = withQuery("/login", { next: afterSignup ?? undefined });
  const [isPending, startTransition] = useTransition();
  const [isGooglePending, setGooglePending] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);
  // Stays on the page beside the button, as well as the toast: some of these name no field.
  const [formError, setFormError] = useState<SignupErrorKey | null>(null);

  useEffect(() => {
    if (initialError) toast.error(t(`errors.${initialError}`));
  }, [initialError, t]);

  const schema = useMemo(
    () =>
      z
        .object({
          email: z.email(t("errors.invalidEmail")),
          password: z
            .string()
            .min(8, t("errors.passwordTooShort"))
            .max(72, t("errors.passwordTooLong")),
          confirmPassword: z.string(),
        })
        .refine((v) => v.password === v.confirmPassword, {
          path: ["confirmPassword"],
          message: t("errors.passwordMismatch"),
        }),
    [t],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const handleResult = (result: SignupResult, email?: string) => {
    if (result.status === "account_created") {
      // Signed in now: the server page renders the store setup.
      router.refresh();
    } else if (result.status === "confirm_email") {
      setConfirmEmail(email ?? "");
    } else if (result.status === "error") {
      if (result.error === "emailTaken")
        form.setError("email", { message: t("errors.emailTaken") });
      else setFormError(result.error);
      toast.error(t(`errors.${result.error}`));
    }
  };

  const onSubmit = (values: FormValues) => {
    setFormError(null);
    startTransition(async () => {
      const result = await signUpWithEmail(
        { subdomain: initialSubdomain, email: values.email, password: values.password },
        afterSignup,
      );
      handleResult(result, values.email);
    });
  };

  // One click: the store is set up after Google.
  const onGoogle = async () => {
    setGooglePending(true);
    setFormError(null);
    const result = await startGoogleSignup(initialSubdomain);
    if (result.status !== "ok") {
      setGooglePending(false);
      handleResult(result);
      return;
    }
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(afterSignup ?? "/")}`,
      },
    });
    if (error) {
      setGooglePending(false);
      toast.error(t("errors.generic"));
    }
  };

  const busy = isPending || isGooglePending;

  // "Check your email": resend, at most once a minute (the server also rate limits).
  const [isResending, startResending] = useTransition();
  const [resendCooldown, setResendCooldown] = useState(0);
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const onResend = () => {
    if (!confirmEmail) return;
    startResending(async () => {
      const result = await resendConfirmation(confirmEmail, afterSignup);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(tAuth("resendSent", { email: confirmEmail }));
      setResendCooldown(60);
    });
  };

  if (confirmEmail !== null) {
    return (
      <AuthShell>
        <span className="mx-auto grid size-[60px] place-items-center rounded-full bg-success-soft text-success">
          <MailCheck className="size-7" />
        </span>
        <AuthHeading
          center
          title={t("confirmTitle")}
          subtitle={t("confirmDescription", { email: confirmEmail })}
        />
        <Note>{t("confirmSpamHint")}</Note>
        <div className="flex flex-col gap-3">
          <SellerButton
            className={PRIMARY_BUTTON}
            onClick={onResend}
            disabled={isResending || resendCooldown > 0}
          >
            {isResending && <Loader2 className="size-[18px] animate-spin" />}
            {resendCooldown > 0
              ? t("resendIn", { seconds: resendCooldown })
              : t("resend")}
          </SellerButton>
          <SellerButton
            variant="outline"
            className={OUTLINE_BUTTON}
            onClick={() => setConfirmEmail(null)}
          >
            {t("useDifferentEmail")}
          </SellerButton>
          <Link
            href={loginHref}
            className={`${AUTH_LINK} grid min-h-10 place-items-center text-[13.5px]`}
          >
            {t("signIn")}
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <SignupProgress step={1} />
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <AuthTabs active="signup" next={afterSignup} />
      <SellerButton
        variant="outline"
        className={GOOGLE_BUTTON}
        onClick={onGoogle}
        disabled={busy}
      >
        {isGooglePending ? (
          <Loader2 className="size-[18px] animate-spin" />
        ) : (
          <GoogleIcon />
        )}
        {t("continueWithGoogle")}
      </SellerButton>
      <div className={AUTH_DIVIDER}>{t("orWithEmail")}</div>

      <Form {...form}>
        <form
          method="post"
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-3.5"
          noValidate
        >
          <div className="flex flex-col gap-4">
            <AuthField
              form={form}
              name="email"
              type="email"
              label={t("email")}
              placeholder={t("emailPlaceholder")}
              autoComplete="email"
              disabled={busy}
            />
            <AuthField
              form={form}
              name="password"
              type="password"
              label={t("password")}
              placeholder={t("passwordPlaceholder")}
              autoComplete="new-password"
              disabled={busy}
              meter
            />
            <AuthField
              form={form}
              name="confirmPassword"
              type="password"
              label={t("confirmPassword")}
              placeholder={t("confirmPasswordPlaceholder")}
              autoComplete="new-password"
              disabled={busy}
            />
          </div>
          {formError && (
            <div role="alert">
              <Note tone="danger" icon={AlertCircle}>
                {t(`errors.${formError}`)}
              </Note>
            </div>
          )}
          <SellerButton type="submit" className={PRIMARY_BUTTON} disabled={busy}>
            {isPending && <Loader2 className="size-[18px] animate-spin" />}
            {t("createAccount")}
            {!isPending && (
              <ArrowRight className="size-[18px] rtl:rotate-180" />
            )}
          </SellerButton>
        </form>
      </Form>

      <p className="text-center text-[13.5px] text-(--s-muted)">
        {t("haveAccount")}{" "}
        <Link href={loginHref} className={`${AUTH_LINK} inline-flex min-h-10 items-center`}>
          {t("signIn")}
        </Link>
      </p>
      <AuthLegal />
    </AuthShell>
  );
}

function GoogleIcon() {
  return (
    <svg className="size-5" viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M47.532 24.553c0-1.632-.132-3.272-.415-4.877H24.48v9.242h12.963a11.11 11.11 0 0 1-4.797 7.293v5.997h7.734c4.542-4.18 7.152-10.353 7.152-17.655Z"
        fill="#4285F4"
      />
      <path
        d="M24.48 48.002c6.473 0 11.932-2.126 15.909-5.794l-7.734-5.997c-2.152 1.464-4.93 2.293-8.166 2.293-6.261 0-11.57-4.224-13.475-9.903H3.033v6.182A23.999 23.999 0 0 0 24.48 48.002Z"
        fill="#34A853"
      />
      <path
        d="M11.005 28.6a14.373 14.373 0 0 1 0-9.189v-6.181H3.033a24.019 24.019 0 0 0 0 21.552L11.005 28.6Z"
        fill="#FBBC04"
      />
      <path
        d="M24.48 9.5a13.04 13.04 0 0 1 9.207 3.597l6.852-6.852A23.065 23.065 0 0 0 24.48.002 23.999 23.999 0 0 0 3.033 13.23l7.972 6.181C12.901 13.724 18.219 9.5 24.48 9.5Z"
        fill="#EA4335"
      />
    </svg>
  );
}
