"use client";

import * as React from "react";
import { CircleAlert, CircleCheck, Eye, EyeOff, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { isPassword, PASSWORD_MIN } from "@workspace/lib/auth";
import { Label } from "@workspace/ui/components/label";
import { cn } from "@workspace/ui/lib/utils";
import { hasArabic, slugify, STORE_ROOT_DOMAIN } from "@/lib/marketing/site.lib";
import { useSlugCheck, type SlugState } from "./slug-check.client";

/** The fields of a new seller, for the sign-up dialog and the page of an invite (F-202d). */

const SignupPhone = React.lazy(() => import("./signup-phone.client"));

export const inputBox =
  "flex h-12 items-center overflow-hidden rounded-[10px] border bg-surface transition-[border-color,box-shadow] focus-within:border-ink-brand focus-within:ring-[3px] focus-within:ring-ink-brand/12";
// 16px on phones so iOS Safari does not zoom in when a field gets focus.
export const inputEl = "h-full min-w-0 flex-1 bg-transparent px-3.5 text-base outline-none sm:text-[15px]";

/** The store address as they type it, checked while they do. */
export function useStoreSlug(initial = "") {
  const [slug, setSlug] = React.useState(initial);
  const [state, setState] = useSlugCheck(slug, initial);
  const status = state.kind === "result" ? state.result.status : null;
  const free = status === "available" || status === "unknown";
  return {
    slug,
    state,
    setSlug,
    ok: Boolean(slug) && free,
    bad: state.kind === "local" || (state.kind === "result" && !free),
    change: (raw: string) => {
      const next = slugify(raw);
      setSlug(next);
      if (next !== raw && hasArabic(raw)) setState({ kind: "local", message: "arabic" });
    },
    /** Somebody took it since the check. */
    taken: () => setState({ kind: "result", result: { status: "taken", subdomain: slug, suggestions: [] } }),
    /** Says so under the field when it is empty. */
    require: () => {
      if (!slug) setState({ kind: "local", message: "required" });
    },
  };
}

export function SlugField({ ref, store }: { ref: React.Ref<HTMLInputElement>; store: ReturnType<typeof useStoreSlug> }) {
  const t = useTranslations("signup");
  return (
    <>
      <FieldLabel htmlFor="signup-slug">{t("slugLabel")}</FieldLabel>
      <div dir="ltr" className={cn(inputBox, store.bad ? "border-destructive" : "border-neutral-200 dark:border-line")}>
        <input
          ref={ref}
          id="signup-slug"
          value={store.slug}
          onChange={(e) => store.change(e.target.value)}
          autoComplete="off"
          spellCheck={false}
          placeholder="yourbrand"
          aria-describedby="signup-slug-hint"
          aria-invalid={store.bad || undefined}
          className={cn(inputEl, "pe-1 font-latin font-semibold text-ink-900")}
        />
        <span className="pe-3.5 font-latin text-[15px] text-neutral-500 dark:text-ink-500">.{STORE_ROOT_DOMAIN}</span>
      </div>
      <SlugHint id="signup-slug-hint" state={store.state} host={`${store.slug}.${STORE_ROOT_DOMAIN}`} onPick={store.setSlug} />
    </>
  );
}

type PasswordFieldProps = {
  ref: React.Ref<HTMLInputElement>;
  value: string;
  onChange: (value: string) => void;
  autoComplete: "new-password" | "current-password";
  bad: boolean;
  /** The id of the line under the field, when there is one. */
  describedBy?: string;
  /** Under the field. */
  children?: React.ReactNode;
};

export function PasswordField({ ref, value, onChange, autoComplete, bad, describedBy, children }: PasswordFieldProps) {
  const t = useTranslations("signup");
  const [shown, setShown] = React.useState(false);
  return (
    <>
      <FieldLabel htmlFor="signup-password" className="mt-1.5">
        {t("password")}
      </FieldLabel>
      <div className={cn(inputBox, bad ? "border-destructive" : "border-neutral-200 dark:border-line")}>
        <input
          ref={ref}
          id="signup-password"
          type={shown ? "text" : "password"}
          dir="ltr"
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={describedBy}
          aria-invalid={bad || undefined}
          className={inputEl}
        />
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? t("hidePassword") : t("showPassword")}
          className="grid h-full w-11 place-items-center text-neutral-600 dark:text-ink-700"
        >
          {shown ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
        </button>
      </div>
      {children}
    </>
  );
}

/** The hint under a password somebody is choosing. `error`: what the server said about it. */
export function NewPasswordHint({ value, touched, error }: { value: string; touched: boolean; error?: string | null }) {
  const t = useTranslations("signup");
  const tooLong = value.length >= PASSWORD_MIN && !isPassword(value);
  const ok = isPassword(value);
  return (
    <Hint id="signup-password-hint" role={error ? "alert" : undefined} tone={error || tooLong ? "bad" : ok ? "ok" : touched ? "bad" : "muted"}>
      {error || t(tooLong ? "passwordTooLong" : ok ? "passwordOk" : "passwordHint")}
    </Hint>
  );
}

type PhoneFieldProps = {
  ref: React.Ref<HTMLInputElement>;
  defaultValue: string;
  /** Gets the number's stored form; empty until it is a full, valid one. */
  onValueChange: (value: string) => void;
  bad: boolean;
  /** The server said so, after they pressed the button. */
  refused?: boolean;
};

export function PhoneField({ ref, defaultValue, onValueChange, refused, ...props }: PhoneFieldProps) {
  const t = useTranslations("signup");
  const bad = props.bad || refused;
  return (
    <>
      <FieldLabel htmlFor="signup-phone" className="mt-1.5">
        {t("phone")}
      </FieldLabel>
      <React.Suspense fallback={<div className={cn(inputBox, "border-neutral-200 dark:border-line")} />}>
        <SignupPhone
          ref={ref}
          id="signup-phone"
          defaultValue={defaultValue}
          onValueChange={onValueChange}
          aria-describedby="signup-phone-hint"
          aria-invalid={bad || undefined}
          className={cn(inputBox, bad ? "border-destructive" : "border-neutral-200 dark:border-line")}
          inputClassName={cn(inputEl, "font-latin")}
        />
      </React.Suspense>
      <Hint id="signup-phone-hint" role={refused ? "alert" : undefined} tone={bad ? "bad" : "muted"}>
        {bad ? t("errors.phoneInvalid") : t("phoneHint")}
      </Hint>
    </>
  );
}

export function GoogleButton({ onClick, disabled, pending }: { onClick: () => void; disabled: boolean; pending: boolean }) {
  const t = useTranslations("signup");
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-[50px] w-full items-center justify-center gap-2.5 rounded-xl border border-neutral-200 dark:border-line text-[15px] font-semibold hover:bg-neutral-50 dark:hover:bg-surface-muted disabled:opacity-60 bg-surface"
    >
      {pending ? (
        <Loader2 className="size-5 animate-spin" aria-hidden />
      ) : (
        <span aria-hidden className="relative size-5 rounded-full bg-[conic-gradient(#ea4335_0_25%,#fbbc05_0_50%,#34a853_0_75%,#4285f4_0)] after:absolute after:inset-1 after:rounded-full after:bg-surface after:content-['']" />
      )}
      {t("google")}
    </button>
  );
}

export function FieldLabel({ className, ...props }: React.ComponentProps<typeof Label>) {
  return <Label className={cn("mb-1.5 text-sm font-semibold text-neutral-800 dark:text-ink-900", className)} {...props} />;
}

export function Hint({ tone, children, ...props }: Omit<React.ComponentProps<"p">, "className"> & { tone: "ok" | "bad" | "muted" }) {
  return (
    <p
      {...props}
      className={cn(
        "mt-1.5 flex min-h-5 items-center gap-1.5 text-[12.5px]",
        tone === "ok" ? "text-success" : tone === "bad" ? "text-destructive" : "text-neutral-600 dark:text-ink-700",
      )}
    >
      {tone === "ok" && children ? <CircleCheck className="size-3.5 flex-none" aria-hidden /> : null}
      {tone === "bad" && children ? <CircleAlert className="size-3.5 flex-none" aria-hidden /> : null}
      {children}
    </p>
  );
}

function SlugHint({ id, state, host, onPick }: { id: string; state: SlugState; host: string; onPick: (slug: string) => void }) {
  const t = useTranslations("signup");

  if (state.kind === "checking") {
    return (
      <p id={id} role="status" className="mt-1.5 flex min-h-5 items-center gap-1.5 text-[12.5px] text-neutral-600 dark:text-ink-700">
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
        {t("checking")}
      </p>
    );
  }
  if (state.kind === "local") {
    return (
      <Hint id={id} tone="bad">
        {t(state.message)}
      </Hint>
    );
  }
  if (state.kind === "result") {
    const { status, suggestions } = state.result;
    if (status === "available") {
      return (
        <Hint id={id} tone="ok">
          {t("available", { host })}
        </Hint>
      );
    }
    if (status === "unknown") {
      return (
        <Hint id={id} tone="muted">
          {t("slugHint")}
        </Hint>
      );
    }
    return (
      <div id={id} role="status" className="mt-1.5 flex min-h-5 flex-wrap items-center gap-1.5 text-[12.5px] text-destructive">
        <CircleAlert className="size-3.5" aria-hidden />
        <span>{t(status)}</span>
        {suggestions.length ? (
          <span className="flex flex-wrap items-center gap-1.5 text-neutral-600 dark:text-ink-700">
            {t("suggestions")}
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onPick(s)}
                className="rounded-full bg-tint px-2 py-0.5 font-latin font-semibold text-ink-brand hover:bg-tint-strong"
              >
                {s}
              </button>
            ))}
          </span>
        ) : null}
      </div>
    );
  }
  return (
    <Hint id={id} tone="muted">
      {t("slugHint")}
    </Hint>
  );
}
