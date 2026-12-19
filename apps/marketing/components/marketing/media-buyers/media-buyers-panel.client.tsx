"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { Phone } from "lucide-react";
import { SocialIcon } from "@workspace/store-sections/social-icon";
import { useLocale, useTranslations } from "next-intl";
import { MEDIA_BUYER_BUCKET, MEDIA_BUYER_CHARGE_MODELS, MEDIA_BUYER_PLATFORMS, mediaBuyerPhotoProblem } from "@workspace/lib/media-buyers";
import type { OwnMediaBuyerProfile } from "@workspace/lib/media-buyers";
import { cn } from "@workspace/ui/lib/utils";
import { GoogleButton } from "@workspace/ui/components/google-button";
import { CtaButton, ctaButtonVariants } from "@/components/marketing/site/cta-button";
import { Field, TextArea, TextInput } from "@/components/marketing/site/field";
import { MediaBuyerLinks } from "./media-buyer-links.client";
import type { MediaBuyerErrorKey, MediaBuyerLoadResult } from "./media-buyers.dto";
import {
  MEDIA_BUYER_AUTH_ERROR_PARAM,
  formFromProfile,
  formToInput,
  invalidFields,
  type MediaBuyerFieldKey,
  type MediaBuyerFormValues,
} from "./media-buyers.lib";
import {
  createMediaBuyerPhotoTicket,
  deleteMediaBuyerProfile,
  loadMediaBuyerState,
  pauseMediaBuyerProfile,
  saveMediaBuyerProfile,
  sendMediaBuyerSignInLink,
} from "./media-buyers.server";

// The phone input brings the phone-number rules (libphonenumber): loaded only once someone is signed in and sees the form.
const MediaBuyerPhone = dynamic(() => import("./media-buyer-phone.client"), {
  ssr: false,
  loading: () => <div aria-hidden className="h-[50px] rounded-[14px] border-[1.5px] border-line-strong bg-surface" />,
});

type Notice = { tone: "ok" | "error"; text: string } | null;

const card = "rounded-card border border-line bg-surface p-6 shadow-soft sm:p-9";
const chip =
  "rounded-full border-[1.5px] px-4 py-2 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-brand";

/** The sign-in step and the profile form of tallaby.com/media-buyers. */
export function MediaBuyersPanel() {
  const t = useTranslations("mediaBuyers.panel");
  const locale = useLocale();
  const [state, setState] = React.useState<MediaBuyerLoadResult | "loading">("loading");
  const [authError, setAuthError] = React.useState(false);

  const refresh = React.useCallback(async () => {
    try {
      setState(await loadMediaBuyerState());
    } catch {
      setState({ signedIn: false });
    }
  }, []);

  React.useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has(MEDIA_BUYER_AUTH_ERROR_PARAM)) {
      setAuthError(true);
      url.searchParams.delete(MEDIA_BUYER_AUTH_ERROR_PARAM);
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    void refresh();
  }, [refresh]);

  const signOut = async () => {
    const supabase = await import("@/supabase/client");
    await supabase.createClient().auth.signOut();
    setState({ signedIn: false });
  };

  return (
    <div id="profile" className={cn(card, "scroll-mt-24")}>
      {state === "loading" ? (
        <p className="m-0 text-slate-ink" role="status">
          {t("loading")}
        </p>
      ) : state.signedIn ? (
        <ProfileForm key={state.profile?.updatedAt ?? "new"} email={state.email} profile={state.profile} onChanged={refresh} onSignOut={signOut} />
      ) : (
        <SignIn locale={locale} authError={authError} />
      )}
    </div>
  );
}

function SignIn({ locale, authError }: { locale: string; authError: boolean }) {
  const t = useTranslations("mediaBuyers.panel");
  const [email, setEmail] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [googlePending, setGooglePending] = React.useState(false);
  const [sentTo, setSentTo] = React.useState<string | null>(null);
  const [error, setError] = React.useState<MediaBuyerErrorKey | null>(authError ? "generic" : null);

  const google = async () => {
    setPending(true);
    setGooglePending(true);
    setError(null);
    // Loaded on this click only, like the seller signup: supabase-js stays out of the first load.
    const supabase = await import("@/supabase/client").catch(() => null);
    if (!supabase) {
      setPending(false);
      setGooglePending(false);
      setError("generic");
      return;
    }
    const { error: oauthError } = await supabase.createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/api/auth/media-buyers-callback?locale=${locale === "en" ? "en" : "ar"}` },
    });
    if (oauthError) {
      setPending(false);
      setGooglePending(false);
      setError("generic");
    }
  };

  const sendLink = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await sendMediaBuyerSignInLink(email, locale).catch(() => ({ ok: false as const, error: "generic" as const }));
    setPending(false);
    if (result.ok) setSentTo(email.trim());
    else setError(result.error);
  };

  return (
    <div className="mx-auto grid max-w-[460px] gap-5 text-center">
      <div>
        <h2 className="m-0 text-2xl font-extrabold text-ink-900">{t("signIn.title")}</h2>
        <p className="mt-2 mb-0 text-slate-ink">{t("signIn.lead")}</p>
      </div>
      <GoogleButton className={cn(ctaButtonVariants({ tone: "outline" }), "w-full")} onClick={google} loading={googlePending} disabled={pending}>
        {t("signIn.google")}
      </GoogleButton>
      <p className="m-0 text-sm text-slate-ink" aria-hidden>
        {t("signIn.or")}
      </p>
      {sentTo ? (
        <p role="status" className="m-0 rounded-[14px] bg-tint p-4 text-ink-900">
          {t("signIn.sent", { email: sentTo })}
        </p>
      ) : (
        <form onSubmit={sendLink} className="grid gap-3 text-start" noValidate>
          <Field label={t("signIn.emailLabel")} htmlFor="mb-signin-email">
            <TextInput
              id="mb-signin-email"
              type="email"
              dir="ltr"
              autoComplete="email"
              inputMode="email"
              placeholder={t("signIn.emailPlaceholder")}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <CtaButton type="submit" tone="amber" className="w-full" disabled={pending || !email.trim()}>
            {pending ? t("signIn.sending") : t("signIn.send")}
          </CtaButton>
        </form>
      )}
      {error ? (
        <p role="alert" className="m-0 text-sm font-semibold text-danger">
          {error === "generic" && authError ? t("signIn.authError") : t(`errors.${error}`)}
        </p>
      ) : null}
    </div>
  );
}

function StatusBanner({ profile }: { profile: OwnMediaBuyerProfile }) {
  const t = useTranslations("mediaBuyers.panel.status");
  const key =
    profile.status === "paused" ? (profile.pausedBy === "admin" ? "pausedByAdmin" : "paused") : profile.status === "rejected" && !profile.rejectReason ? "rejectedNoReason" : profile.status;
  const tone =
    profile.status === "approved" ? "border-success/30 bg-success-soft" : profile.status === "rejected" ? "border-danger/30 bg-danger/5" : "border-line-kick bg-tint";
  return (
    <div role="status" className={cn("rounded-[14px] border p-4", tone)}>
      <b className="block text-ink-900">{t(`${key}.title`)}</b>
      <span className="text-sm text-ink-700">{t(`${key}.body`, { reason: profile.rejectReason ?? "" })}</span>
    </div>
  );
}

function ProfileForm({
  email,
  profile,
  onChanged,
  onSignOut,
}: {
  email: string;
  profile: OwnMediaBuyerProfile | null;
  onChanged: () => Promise<void>;
  onSignOut: () => Promise<void>;
}) {
  const t = useTranslations("mediaBuyers.panel");
  const [values, setValues] = React.useState<MediaBuyerFormValues>(() => formFromProfile(profile, email));
  const [photoUrl, setPhotoUrl] = React.useState<string | null>(profile?.photoUrl ?? null);
  const [bad, setBad] = React.useState<MediaBuyerFieldKey[]>([]);
  const [busy, setBusy] = React.useState<"save" | "photo" | "pause" | "delete" | null>(null);
  const [notice, setNotice] = React.useState<Notice>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const objectUrl = React.useRef<string | null>(null);

  React.useEffect(() => () => {
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
  }, []);

  const set = <K extends keyof MediaBuyerFormValues>(key: K, value: MediaBuyerFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setBad((current) => current.filter((field) => field !== key));
  };
  const fail = (error: MediaBuyerErrorKey) => setNotice({ tone: "error", text: t(`errors.${error}`) });

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (mediaBuyerPhotoProblem(file)) return fail("invalidPhoto");
    setBusy("photo");
    setNotice(null);
    try {
      const ticket = await createMediaBuyerPhotoTicket({ type: file.type, size: file.size });
      if (!ticket.ok) return fail(ticket.error);
      const supabase = await import("@/supabase/client");
      const { error } = await supabase.createClient().storage.from(MEDIA_BUYER_BUCKET).uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: file.type });
      if (error) return fail("generic");
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = URL.createObjectURL(file);
      setPhotoUrl(objectUrl.current);
      set("photoPath", ticket.path);
    } catch {
      fail("generic");
    } finally {
      setBusy(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setNotice(null);
    const invalid = invalidFields(values);
    if (invalid.length) {
      setBad(invalid);
      return;
    }
    setBusy("save");
    const result = await saveMediaBuyerProfile(formToInput(values)).catch(() => ({ ok: false as const, error: "generic" as const }));
    setBusy(null);
    if (!result.ok) return fail(result.error);
    const backToReview = result.status === "pending" && profile?.status === "approved";
    await onChanged();
    setNotice({ tone: "ok", text: t(backToReview || !profile ? "actions.savedReview" : "actions.saved") });
  };

  const pause = async (paused: boolean) => {
    setBusy("pause");
    setNotice(null);
    const result = await pauseMediaBuyerProfile(paused).catch(() => ({ ok: false as const, error: "generic" as const }));
    setBusy(null);
    if (!result.ok) return fail(result.error);
    await onChanged();
  };

  const remove = async () => {
    setBusy("delete");
    const result = await deleteMediaBuyerProfile().catch(() => ({ ok: false as const, error: "generic" as const }));
    setBusy(null);
    setConfirmDelete(false);
    if (!result.ok) return fail(result.error);
    await onChanged();
  };

  const err = (key: MediaBuyerFieldKey) => (bad.includes(key) ? <p className="mt-1.5 mb-0 text-sm font-semibold text-danger">{t(`invalid.${key}`)}</p> : null);
  const invalidClass = (key: MediaBuyerFieldKey) => (bad.includes(key) ? "border-danger" : undefined);
  const canPause = profile && (profile.status === "approved" || profile.status === "pending");
  const canResume = profile && profile.status === "paused" && profile.pausedBy === "buyer";

  return (
    <form onSubmit={save} className="grid gap-7" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0 text-2xl font-extrabold text-ink-900">{t("title")}</h2>
        <span className="text-sm text-slate-ink">
          {t("signedAs", { email })}{" "}
          <button type="button" onClick={onSignOut} className="font-bold text-ink-brand underline">
            {t("signOut")}
          </button>
        </span>
      </div>

      {profile ? <StatusBanner profile={profile} /> : null}
      <p className="m-0 rounded-[14px] bg-tint p-4 text-sm text-ink-700">{t("reviewNote")}</p>

      <div className="flex flex-wrap items-center gap-4">
        <span className="grid size-24 flex-none place-items-center overflow-hidden rounded-full border border-line bg-tint">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- a signed-in buyer's own photo (public bucket URL or a local preview)
            <img src={photoUrl} alt={t("fields.photoAlt")} className="size-full object-cover" />
          ) : null}
        </span>
        <div className="grid gap-1.5">
          <b className="text-sm text-ink-700">{t("fields.photo")}</b>
          <div className="flex flex-wrap gap-2">
            <CtaButton type="button" tone="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
              {busy === "photo" ? t("actions.uploading") : photoUrl ? t("fields.photoChange") : t("fields.photoChoose")}
            </CtaButton>
            {photoUrl ? (
              <CtaButton
                type="button"
                tone="outline"
                size="sm"
                onClick={() => {
                  setPhotoUrl(null);
                  set("photoPath", null);
                }}
                disabled={busy !== null}
              >
                {t("fields.photoRemove")}
              </CtaButton>
            ) : null}
          </div>
          <span className="text-xs text-slate-ink">{t("fields.photoHelp")}</span>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(event) => void pickPhoto(event.target.files?.[0])} />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-[2fr_1fr]">
        <Field label={t("fields.name")} htmlFor="mb-name">
          <TextInput id="mb-name" value={values.displayName} maxLength={80} autoComplete="name" className={invalidClass("displayName")} onChange={(event) => set("displayName", event.target.value)} />
          {err("displayName")}
        </Field>
        <Field label={t("fields.years")} htmlFor="mb-years">
          <TextInput id="mb-years" inputMode="numeric" dir="ltr" value={values.yearsExperience} maxLength={3} className={invalidClass("yearsExperience")} onChange={(event) => set("yearsExperience", event.target.value.replace(/\D/g, ""))} />
          {err("yearsExperience")}
        </Field>
      </div>

      <Field label={t("fields.about")} htmlFor="mb-about">
        <TextArea id="mb-about" value={values.about} maxLength={1000} className={invalidClass("about")} onChange={(event) => set("about", event.target.value)} />
        <p className="mt-1.5 mb-0 text-xs text-slate-ink">{t("fields.aboutHelp")}</p>
        {err("about")}
      </Field>

      <fieldset className="m-0 grid gap-2 border-0 p-0">
        <legend className="mb-1.5 text-sm font-semibold text-ink-700">{t("fields.charge")}</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {MEDIA_BUYER_CHARGE_MODELS.map((model) => (
            <label key={model} className={cn(chip, "cursor-pointer has-[:focus-visible]:outline-2", values.chargeModel === model ? "border-ink-brand bg-tint text-ink-brand" : "border-line-strong bg-surface text-ink-700")}>
              <input type="radio" name="mb-charge" value={model} checked={values.chargeModel === model} onChange={() => set("chargeModel", model)} className="sr-only" />
              {t(`charge.${model}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="m-0 grid gap-2 border-0 p-0">
        <legend className="mb-1 text-sm font-semibold text-ink-700">{t("fields.platforms")}</legend>
        <span className="text-xs text-slate-ink">{t("fields.platformsHelp")}</span>
        <div className="flex flex-wrap gap-2">
          {MEDIA_BUYER_PLATFORMS.map((platform) => {
            const on = values.platforms.includes(platform);
            return (
              <button
                key={platform}
                type="button"
                aria-pressed={on}
                onClick={() => set("platforms", on ? values.platforms.filter((p) => p !== platform) : [...values.platforms, platform])}
                className={cn(chip, on ? "border-ink-brand bg-tint text-ink-brand" : "border-line-strong bg-surface text-ink-700")}
              >
                {t(`platforms.${platform}`)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid gap-5">
        <div>
          <h3 className="m-0 text-lg font-bold text-ink-900">{t("fields.contactTitle")}</h3>
          <p className="mt-1 mb-0 text-sm text-slate-ink">{t("fields.contactHelp")}</p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t("fields.email")} htmlFor="mb-email">
            <TextInput id="mb-email" type="email" dir="ltr" autoComplete="email" value={values.email} maxLength={254} className={invalidClass("email")} onChange={(event) => set("email", event.target.value)} />
            {err("email")}
          </Field>
          <Field
            label={
              <span className="inline-flex items-center gap-1.5">
                <Phone aria-hidden className="size-4 text-slate-ink" />
                {t("fields.phone")}
                <SocialIcon platform="whatsapp" className="size-4 text-[#25D366]" />
              </span>
            }
            htmlFor="mb-phone"
          >
            <MediaBuyerPhone id="mb-phone" defaultValue={values.phone} invalid={bad.includes("phone")} onValueChange={(phone) => set("phone", phone)} />
            <p className="mt-1.5 mb-0 text-xs text-slate-ink">{t("fields.phoneHelp")}</p>
            {err("phone")}
          </Field>
        </div>
        <div className="grid gap-3">
          <b className="text-sm text-ink-700">{t("fields.links")}</b>
          <span className="-mt-2 text-xs text-slate-ink">{t("fields.linksHelp")}</span>
          <MediaBuyerLinks values={values.links} onChange={(key, value) => set("links", { ...values.links, [key]: value })} />
          {err("links")}
        </div>
      </div>

      {notice ? (
        <p role={notice.tone === "error" ? "alert" : "status"} className={cn("m-0 text-sm font-semibold", notice.tone === "error" ? "text-danger" : "text-success")}>
          {notice.text}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <CtaButton type="submit" tone="amber" disabled={busy !== null}>
          {busy === "save" ? t("actions.saving") : profile ? t("actions.save") : t("actions.create")}
        </CtaButton>
        {canPause ? (
          <CtaButton type="button" tone="outline" onClick={() => pause(true)} disabled={busy !== null}>
            {t("actions.pause")}
          </CtaButton>
        ) : null}
        {canResume ? (
          <CtaButton type="button" tone="outline" onClick={() => pause(false)} disabled={busy !== null}>
            {t("actions.resume")}
          </CtaButton>
        ) : null}
        {profile ? (
          <button type="button" onClick={() => setConfirmDelete(true)} disabled={busy !== null} className="ms-auto text-sm font-bold text-danger underline">
            {t("actions.delete")}
          </button>
        ) : null}
      </div>

      {confirmDelete ? (
        <div role="alertdialog" aria-labelledby="mb-del-title" className="grid gap-3 rounded-[14px] border border-danger/30 bg-danger/5 p-4">
          <b id="mb-del-title" className="text-ink-900">
            {t("actions.deleteTitle")}
          </b>
          <span className="text-sm text-ink-700">{t("actions.deleteBody")}</span>
          <div className="flex gap-2">
            <CtaButton type="button" tone="dark" size="sm" onClick={remove} disabled={busy !== null}>
              {t("actions.deleteConfirm")}
            </CtaButton>
            <CtaButton type="button" tone="outline" size="sm" onClick={() => setConfirmDelete(false)}>
              {t("actions.cancel")}
            </CtaButton>
          </div>
        </div>
      ) : null}
    </form>
  );
}

