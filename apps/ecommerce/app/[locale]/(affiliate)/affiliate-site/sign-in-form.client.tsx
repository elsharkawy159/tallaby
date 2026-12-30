"use client";

import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { type SignInError, type SignInResult, sendSignInCode, signIn } from "./affiliate.actions";

const FIELD = "h-12 w-full rounded-xl border border-(--a-line) bg-white px-3 text-base text-(--a-ink) outline-none focus:border-(--a-brand) focus:ring-4 focus:ring-(--a-brand)/10";
const BUTTON = "h-12 rounded-full bg-(--a-amber) px-6 text-sm font-bold text-(--a-ink) transition-opacity hover:opacity-90 disabled:opacity-50";

/** Email, then the 6-digit code. Signing in sets the cookie, and the page comes back with the earnings. */
export function SignInForm() {
  const t = useTranslations("affiliatePortal");
  const id = useId();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<SignInError | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (action: () => Promise<SignInResult>, onDone?: () => void) =>
    startTransition(async () => {
      setError(null);
      try {
        const result = await action();
        if (result.success) onDone?.();
        else setError(result.error);
      } catch {
        setError("generic");
      }
    });

  return (
    <section className="mx-auto max-w-md rounded-2xl border border-(--a-line) bg-white p-6">
      <h1 className="text-2xl font-bold text-(--a-ink)">{t("signIn.title")}</h1>
      <p className="mt-1 text-sm leading-7 text-(--a-muted)">
        {sent
          ? t.rich("signIn.sent", {
              email: () => (
                <bdi dir="ltr" className="font-bold break-all text-(--a-ink)">
                  {email}
                </bdi>
              ),
            })
          : t("signIn.lead")}
      </p>
      <form
        className="mt-5 flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (sent) run(() => signIn(email, code));
          else run(() => sendSignInCode(email), () => setSent(true));
        }}
      >
        <label htmlFor={`${id}-field`} className="text-sm font-semibold text-(--a-ink)">
          {sent ? t("signIn.code") : t("signIn.email")}
        </label>
        {sent ? (
          <input
            key="code"
            id={`${id}-field`}
            className={`${FIELD} text-center text-xl font-bold tracking-[0.4em]`}
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            aria-invalid={error !== null}
            aria-describedby={error ? `${id}-error` : undefined}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/\D/g, ""))}
          />
        ) : (
          <input
            key="email"
            id={`${id}-field`}
            className={FIELD}
            dir="ltr"
            type="email"
            autoComplete="email"
            maxLength={320}
            required
            aria-invalid={error !== null}
            aria-describedby={error ? `${id}-error` : undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
        {error && (
          <p id={`${id}-error`} role="alert" className="text-sm text-red-700">
            {t(`errors.${error}`)}
          </p>
        )}
        <button type="submit" className={BUTTON} disabled={pending}>
          {sent ? t("signIn.submit") : t("signIn.send")}
        </button>
        {sent && (
          <button
            type="button"
            className="min-h-10 text-sm font-semibold text-(--a-brand) hover:underline"
            disabled={pending}
            onClick={() => {
              setSent(false);
              setCode("");
              setError(null);
            }}
          >
            {t("signIn.other")}
          </button>
        )}
      </form>
    </section>
  );
}
