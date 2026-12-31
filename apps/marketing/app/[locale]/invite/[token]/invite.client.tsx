"use client";

import * as React from "react";
import { Check, CircleAlert, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { isPassword } from "@workspace/lib/auth";
import { cn } from "@workspace/ui/lib/utils";
import { cameBackUnfinished, keepToken, takeToken, tokenHere } from "@/components/marketing/invite/back-to-invite.client";
import {
  FieldLabel, GoogleButton, Hint, inputBox, inputEl, NewPasswordHint, PasswordField, PhoneField, SlugField, useStoreSlug,
} from "@/components/marketing/signup/signup-fields.client";
import { ContactBox } from "@/components/marketing/signup/partner-code-field.client";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { answerOr } from "@/lib/answer-or.lib";
import type { InviteAnswer, InviteError, InviteMode, InviteView } from "@/lib/invites/invite.types";
import { CONTACT, DASHBOARD_URL, LOGIN_URL, STORE_ROOT_DOMAIN } from "@/lib/marketing/site.lib";
import { openStore, sendPasswordLink, signOutAndContinue, startWithGoogle } from "./invite.server";

type OpenView = Extract<InviteView, { state: "open" }>;
type Done = Extract<InviteAnswer, { status: "done" }>;
type ShownError = InviteError | "connection" | "googleUnfinished";

const LOST = { status: "error", error: "connection" } as const;
const LOST_STEP = { error: "connection" } as const;
/** The words of these are the sign-up's own. */
const SIGNUP_ERRORS = ["connection", "phoneInvalid", "invalidSubdomain", "subdomainTaken"] as const;
const isSignupError = (error: ShownError): error is (typeof SIGNUP_ERRORS)[number] => (SIGNUP_ERRORS as readonly string[]).includes(error);
/** Said under the password itself. */
const isPasswordError = (error: ShownError | null): error is "wrongPassword" | "passwordRules" | "weakPassword" => error === "wrongPassword" || error === "passwordRules" || error === "weakPassword";

const link = "font-semibold text-ink-brand underline-offset-4 hover:underline disabled:opacity-60";
/** A full page load, so the next page starts afresh without this address. */
const homePath = (locale: string) => (locale === "ar" ? "/" : `/${locale}`);

/**
 * The page of an invite. A sign-in or a new store changes the cookies, and Next.js then sends
 * the page again: the finished store, kept here, stays in view although its invite is over.
 */
export function InvitePanel({ view }: { view: InviteView }) {
  const [done, setDone] = React.useState<Done | null>(null);
  const [ended, setEnded] = React.useState(false);

  // The address has the token again, so the tab needn't keep it.
  React.useEffect(() => {
    takeToken();
    // Back from Google by the browser's button: the page of before would still be waiting.
    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      takeToken();
      window.location.reload();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  if (done) return <StoreReady done={done} />;
  if (ended || view.state === "invalid") return <Ended focus={ended} />;
  if (view.state !== "open") return <NotNow why={view.state} />;
  return <OpenInvite view={view} onDone={setDone} onEnded={() => setEnded(true)} />;
}

/** `focus`: it took the place of what they pressed, so keyboard and screen-reader users go on from here. */
function Title({ children, focus }: { children: React.ReactNode; focus?: boolean }) {
  const ref = React.useRef<HTMLHeadingElement>(null);
  React.useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <h1 ref={ref} tabIndex={-1} className="text-2xl leading-[1.35] font-extrabold text-balance text-ink-900 outline-none">
      {children}
    </h1>
  );
}

function Text({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("mt-2 text-[15px] leading-[1.7] text-pretty text-ink-700", className)}>{children}</p>;
}

function ErrorLine({ error }: { error: ShownError | null }) {
  const t = useTranslations("invite.errors");
  const ts = useTranslations("signup.errors");
  if (!error || error === "invalid" || error === "other" || error === "contact") return null;
  return (
    <p role="alert" className="mt-2 flex items-start gap-1.5 text-sm leading-[1.6] text-destructive">
      <CircleAlert className="mt-0.5 size-4 flex-none" aria-hidden />
      <span>{isSignupError(error) ? ts(error) : t(error)}</span>
    </p>
  );
}

function StoreReady({ done }: { done: Done }) {
  const t = useTranslations("signup");
  return (
    <div className="text-center">
      <span className="mx-auto mb-[18px] grid size-16 place-items-center rounded-full bg-success-soft text-success">
        <Check className="size-[30px]" aria-hidden />
      </span>
      <Title focus>{t("doneTitle")}</Title>
      <span dir="ltr" className="mt-2.5 mb-[22px] inline-block max-w-full truncate rounded-[10px] bg-tint px-3.5 py-2 font-latin text-[15px] font-bold text-ink-brand">
        {done.subdomain}.{STORE_ROOT_DOMAIN}
      </span>
      <div className="grid gap-2">
        <CtaButton asChild className="w-full rounded-xl">
          <a href={`${DASHBOARD_URL}products/add`}>{t("addProduct")}</a>
        </CtaButton>
        <CtaButton asChild tone="outline" className="w-full rounded-xl">
          <a href={`${DASHBOARD_URL}?welcome=1${done.signup ? `&signup=${done.signup}` : ""}`}>{t("goDashboard")}</a>
        </CtaButton>
      </div>
    </div>
  );
}

function Ended({ focus }: { focus: boolean }) {
  const t = useTranslations("invite.invalid");
  const home = homePath(useLocale());
  return (
    <div className="text-center">
      <Title focus={focus}>{t("title")}</Title>
      <Text>{t("body")}</Text>
      <CtaButton asChild className="mt-6 w-full rounded-xl">
        <a href={`${home}#signup`}>{t("button")}</a>
      </CtaButton>
      <a href={LOGIN_URL} className={cn(link, "mt-4 inline-block text-sm")}>
        {t("login")}
      </a>
    </div>
  );
}

function NotNow({ why }: { why: "busy" | "failed" }) {
  const t = useTranslations("invite");
  return (
    <div className="text-center">
      <Title>{t("wait.title")}</Title>
      <Text>{t(`errors.${why}`)}</Text>
      <CtaButton type="button" tone="outline" className="mt-6 w-full rounded-xl" onClick={() => window.location.reload()}>
        {t("wait.retry")}
      </CtaButton>
    </div>
  );
}

function OpenInvite({ view, onDone, onEnded }: { view: OpenView; onDone: (done: Done) => void; onEnded: () => void }) {
  const t = useTranslations("invite");
  const [answered, setAnswered] = React.useState<InviteMode | null>(null);
  const mode = answered ?? view.mode;
  const { from } = view;

  if (mode.kind === "other") return <SomebodyElse current={mode.email} email={view.email} focus={answered !== null} onEnded={onEnded} />;
  if (mode.kind === "contact") {
    return (
      <div className="text-center">
        <Title focus={answered !== null}>{t("contact.title")}</Title>
        <Text>
          {t.rich("contact.body", {
            email: CONTACT.email,
            mail: (text) => (
              <a href={`mailto:${CONTACT.email}`} dir="ltr" className={link}>
                {text}
              </a>
            ),
          })}
        </Text>
      </div>
    );
  }
  return (
    <>
      <Title>{t("title")}</Title>
      <Text>{from.name ? t.rich(`from.${from.kind}`, { name: from.name, who: (text) => <bdi className="wrap-anywhere">{text}</bdi> }) : t(from.kind === "partner" ? "from.aPartner" : "from.tallaby")}</Text>
      <Text className="mt-0.5 mb-5">{t("promise")}</Text>
      <StoreForm email={view.email} byPartner={from.kind === "partner"} mode={mode} onMode={setAnswered} onDone={onDone} onEnded={onEnded} />
    </>
  );
}

function SomebodyElse({ current, email, focus, onEnded }: { current: string | null; email: string; focus: boolean; onEnded: () => void }) {
  const t = useTranslations("invite.other");
  const [error, setError] = React.useState<ShownError | null>(null);
  const [pending, startTransition] = React.useTransition();
  const b = (text: React.ReactNode) => (
    <b dir="ltr" className="wrap-anywhere text-ink-900">
      {text}
    </b>
  );

  const leave = () =>
    startTransition(async () => {
      setError(null);
      const answer = await answerOr<{ error: ShownError | null }>(signOutAndContinue(tokenHere()), LOST_STEP);
      if (answer.error === "invalid") onEnded();
      else if (answer.error) setError(answer.error);
      else window.location.reload();
    });

  return (
    <div className="text-center">
      <Title focus={focus}>{t("title")}</Title>
      <Text>{current ? t.rich("body", { current, email, b }) : t.rich("bodyNoEmail", { email, b })}</Text>
      <ErrorLine error={error} />
      <CtaButton type="button" className="mt-6 w-full rounded-xl" onClick={leave} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {t("button")}
      </CtaButton>
      <p className="mt-3 text-[13px] text-neutral-600 dark:text-ink-700">{t("note")}</p>
    </div>
  );
}

type FormMode = Extract<InviteMode, { kind: "new" | "sign_in" | "signed_in" }>;

function StoreForm({ email, byPartner, mode, onMode, onDone, onEnded }: { email: string; byPartner: boolean; mode: FormMode; onMode: (mode: InviteMode) => void; onDone: (done: Done) => void; onEnded: () => void }) {
  const t = useTranslations("invite");
  const ts = useTranslations("signup");
  const locale = useLocale();
  const store = useStoreSlug();
  const [password, setPassword] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [contact, setContact] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  const [error, setError] = React.useState<ShownError | null>(null);
  const [linkSent, setLinkSent] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [pending, startTransition] = React.useTransition();
  const [sending, startSending] = React.useTransition();
  const passwordRef = React.useRef<HTMLInputElement>(null);
  const slugRef = React.useRef<HTMLInputElement>(null);
  const phoneRef = React.useRef<HTMLInputElement>(null);
  const introRef = React.useRef<HTMLParagraphElement>(null);
  const linkSentRef = React.useRef<HTMLParagraphElement>(null);
  const busy = pending || sending || leaving;

  const asksPassword = mode.kind === "new" || (mode.kind === "sign_in" && mode.password);
  // Without a password the store waits until they are signed in.
  const canCreate = asksPassword || mode.kind === "signed_in";
  const passwordOk = mode.kind === "new" ? isPassword(password) : password !== "";
  // Each problem is said once: under its own field, or else above the button.
  const passwordError = asksPassword && isPasswordError(error) ? error : null;
  const passwordMissing = mode.kind === "sign_in" && touched && password === "" ? "passwordMissing" : null;
  const signInProblem = passwordError ?? passwordMissing;
  const phoneError = canCreate && error === "phoneInvalid";
  const slugError = canCreate && error === "subdomainTaken";

  React.useEffect(() => {
    if (cameBackUnfinished()) setError("googleUnfinished");
  }, []);

  React.useEffect(() => {
    const field = isPasswordError(error) ? passwordRef : error === "phoneInvalid" ? phoneRef : error === "subdomainTaken" || error === "invalidSubdomain" ? slugRef : null;
    // The answer may have taken the field and the button away: then the line that says how to go on.
    if (field) (field.current ?? introRef.current)?.focus();
  }, [error]);

  // It took the place of the button they pressed.
  React.useEffect(() => {
    if (linkSent) linkSentRef.current?.focus();
  }, [linkSent]);

  const refused = (answer: { error: ShownError | null; mode?: InviteMode }) => {
    if (answer.error === "invalid") return onEnded();
    setError(answer.error);
    if (answer.mode) onMode(answer.mode);
    if (answer.error === "subdomainTaken") store.taken();
  };

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setTouched(true);
    setError(null);
    store.require();
    const firstBad = (
      [
        [!asksPassword || passwordOk, passwordRef],
        [store.ok, slugRef],
        [phone !== "", phoneRef],
      ] as const
    ).find(([ok]) => !ok);
    if (firstBad) return firstBad[1].current?.focus();
    startTransition(async () => {
      const answer = await answerOr<InviteAnswer | typeof LOST>(openStore(tokenHere(), { password: asksPassword ? password : "", subdomain: store.slug, phone, contact }), LOST);
      if (answer.status === "done") onDone(answer);
      else refused(answer);
    });
  };

  const onGoogle = async () => {
    setError(null);
    setLeaving(true);
    const token = tokenHere();
    const answer = await answerOr<{ error: ShownError | null; url?: string }>(startWithGoogle(token, locale), LOST_STEP);
    if (answer.url) {
      try {
        keepToken(token);
        window.location.assign(answer.url);
        return;
      } catch {
        // The browser keeps nothing, so they couldn't come back.
      }
    }
    setLeaving(false);
    // Somebody else signed in here in another tab: the page says so once it is read again.
    if (answer.error === "other") window.location.reload();
    else refused({ error: answer.error ?? "failed" });
  };

  const onPasswordLink = () =>
    startSending(async () => {
      setError(null);
      const answer = await answerOr<{ error: ShownError | null }>(sendPasswordLink(tokenHere()), LOST_STEP);
      if (answer.error) refused(answer);
      else setLinkSent(true);
    });

  const intro = mode.kind === "signed_in" ? t("signedIn") : mode.kind === "sign_in" ? t(mode.password ? "signIn" : "signInOther") : null;
  const passwordLink =
    mode.kind !== "sign_in" ? null : linkSent ? (
      <Hint ref={linkSentRef} role="status" tabIndex={-1} tone="ok">
        {t("linkSent")}
      </Hint>
    ) : (
      <button type="button" onClick={onPasswordLink} disabled={busy} className={cn(link, "mt-2 mb-1 text-start text-[13px]")}>
        {t(mode.password ? "forgot" : "choosePassword")}
      </button>
    );

  return (
    // `post`: before the scripts load, a press must not put the password in the address.
    <form method="post" onSubmit={onSubmit} noValidate>
      <FieldLabel htmlFor="invite-email">{ts("email")}</FieldLabel>
      <div className={cn(inputBox, "border-neutral-200 bg-neutral-50 dark:border-line dark:bg-surface-muted")}>
        <input
          id="invite-email"
          type="email"
          dir="ltr"
          readOnly
          autoComplete="username"
          value={email}
          aria-describedby="invite-email-hint"
          className={cn(inputEl, "truncate text-neutral-700 dark:text-ink-700")}
        />
      </div>
      <Hint id="invite-email-hint" tone="muted">
        {t("emailNote")}
      </Hint>

      {intro ? <p ref={introRef} tabIndex={-1} className="my-3 rounded-[10px] bg-tint px-3.5 py-2.5 text-sm leading-[1.6] text-ink-900 outline-none">{intro}</p> : null}

      {mode.kind === "sign_in" && mode.google ? (
        <>
          <GoogleButton onClick={onGoogle} disabled={busy} pending={leaving} />
          <ErrorLine error={error === "googleUnfinished" ? error : null} />
          <div className="my-3 flex items-center gap-3 text-[13px] text-neutral-500 before:h-px before:flex-1 before:bg-neutral-200 before:content-[''] after:h-px after:flex-1 after:bg-neutral-200 after:content-[''] dark:text-ink-500 dark:before:bg-surface-muted dark:after:bg-surface-muted">
            {ts("or")}
          </div>
        </>
      ) : null}

      {asksPassword ? (
        <PasswordField
          ref={passwordRef}
          value={password}
          onChange={(value) => {
            setPassword(value);
            if (passwordError) setError(null);
          }}
          autoComplete={mode.kind === "new" ? "new-password" : "current-password"}
          bad={passwordError !== null || (touched && !passwordOk)}
          describedBy={mode.kind === "new" || signInProblem ? "signup-password-hint" : undefined}
        >
          {mode.kind === "new" ? (
            <NewPasswordHint value={password} touched={touched} error={passwordError ? t(`errors.${passwordError}`) : null} />
          ) : (
            <>
              {signInProblem ? (
                <Hint id="signup-password-hint" role="alert" tone="bad">
                  {t(`errors.${signInProblem}`)}
                </Hint>
              ) : null}
              {passwordLink}
            </>
          )}
        </PasswordField>
      ) : (
        passwordLink
      )}

      {canCreate ? (
        <>
          <div className="mt-1.5">
            <SlugField ref={slugRef} store={store} />
          </div>
          <PhoneField
            ref={phoneRef}
            defaultValue={phone}
            onValueChange={(value) => {
              setPhone(value);
              if (phoneError) setError(null);
            }}
            bad={touched && !phone}
            refused={phoneError}
          />
          {byPartner && <ContactBox checked={contact} onChange={setContact} className="mt-1 mb-2" />}
        </>
      ) : null}

      <ErrorLine error={passwordError || phoneError || slugError || error === "googleUnfinished" ? null : error} />

      {canCreate ? (
        <>
          <CtaButton type="submit" disabled={busy} className="mt-3 w-full rounded-xl">
            {pending ? (
              <>
                <Loader2 className="animate-spin" aria-hidden />
                {ts("creating")}
              </>
            ) : (
              ts("submit")
            )}
          </CtaButton>
          <p className="mt-3.5 text-center text-xs text-neutral-600 dark:text-ink-700">
            {ts.rich("terms", {
              terms: (text) => (
                <a href={`${homePath(locale).replace(/\/$/, "")}/terms`} target="_blank" rel="noreferrer" className="text-ink-brand underline-offset-2 hover:underline">
                  {text}
                </a>
              ),
              privacy: (text) => (
                <a href={`${homePath(locale).replace(/\/$/, "")}/privacy`} target="_blank" rel="noreferrer" className="text-ink-brand underline-offset-2 hover:underline">
                  {text}
                </a>
              ),
            })}
          </p>
        </>
      ) : null}
    </form>
  );
}
