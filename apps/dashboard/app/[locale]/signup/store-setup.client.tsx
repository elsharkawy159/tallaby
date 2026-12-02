"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, ArrowLeft, ArrowRight, Loader2, LogOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { z } from "zod";

import { Form, FormField, FormItem, FormMessage } from "@workspace/ui/components/form";

import { logout } from "@/actions/auth";
import { Note, SellerButton } from "@/components/seller-ui";
import { SubdomainField } from "@/components/stores/subdomain-field.client";
import { useRouter } from "@/i18n/navigation";
import { withQuery } from "@/lib/auth/after-signup.lib";
import type { NicheChoices } from "@/lib/stores/niche-choices.lib";
import { cn } from "@/lib/utils";
import { AuthField } from "../login/auth-field.client";
import { AuthShell } from "../login/auth-shell.client";
import { AUTH_LINK, AuthHeading, PRIMARY_BUTTON } from "../login/auth-ui";
import { IndustryPicker } from "./industry-picker.client";
import { addressFromBrandName } from "./signup-address.lib";
import type { SignupErrorKey } from "./signup.dto";
import { SignupProgress } from "./signup-progress.client";
import { checkSignupSubdomain, createStoreForCurrentUser } from "./signup.server";

const EGYPT_MOBILE = /^(?:\+20|0020|0)?1[0125]\d{8}$/;
/** The "Something else" niche chip: saved as no niche. */
const NICHE_OTHER = "other";

type FormValues = {
  /** A catalogue industry id, or `OTHER_INDUSTRY_ID` for the seller's own words. */
  industry: string;
  /** The seller's own words (the «Use "…"» tile of the industry search). */
  industryOther: string;
  /** A niche id of the chosen industry, `NICHE_OTHER` ("Something else") or "" (not picked). Optional. */
  niche: string;
  brandName: string;
  subdomain: string;
  phone: string;
};

type Step = "industry" | "store";

/** The field a server error belongs to; the others show beside the button. */
const ERROR_FIELD: Partial<Record<SignupErrorKey, keyof FormValues>> = {
  industryRequired: "industry",
  industryNotAllowed: "industry",
  brandNameInvalid: "brandName",
  invalidSubdomain: "subdomain",
  subdomainTaken: "subdomain",
  phoneInvalid: "phone",
};

/**
 * Signup once signed in, without a store yet: what the store sells, then its
 * brand name, address and WhatsApp number (owner, 2026-12-02). Both steps stay
 * mounted, so going back and forth keeps every choice.
 */
export function StoreSetup({
  signedInEmail,
  initialError,
  initialSubdomain = "",
  afterSignup = null,
  nicheOptions = {},
}: {
  signedInEmail: string;
  initialError: SignupErrorKey | null;
  /** The address claimed on tallaby.com, if any: the brand name never overwrites it. */
  initialSubdomain?: string;
  /** Where to go once the store exists, when the seller came for it. */
  afterSignup?: string | null;
  /** Niche chips per industry id, in the page's language (owner, 2026-11-15). */
  nicheOptions?: NicheChoices;
}) {
  const t = useTranslations("signup");
  const locale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [isSigningOut, setSigningOut] = useState(false);
  const [step, setStep] = useState<Step>("industry");
  const [available, setAvailable] = useState(false);
  // Stays on the page beside the button, as well as the toast: these name no field.
  const [formError, setFormError] = useState<SignupErrorKey | null>(null);
  const industryTitle = useRef<HTMLHeadingElement>(null);
  const lastFilled = useRef("");
  const shownStep = useRef<Step>("industry");

  useEffect(() => {
    if (initialError) toast.error(t(`errors.${initialError}`));
  }, [initialError, t]);

  const schema = useMemo(
    () =>
      z.object({
        industry: z.string().min(1, t("errors.industryRequired")),
        // The picker checks the typed words (length, blocklist); the server checks again.
        industryOther: z.string().max(60),
        niche: z.string(),
        // Same limits as the server's storeNameSchema.
        brandName: z.string().trim().min(2, t("errors.brandNameInvalid")).max(80, t("errors.brandNameInvalid")),
        subdomain: z.string().trim().min(3, t("tooShort")).max(32, t("tooLong")),
        phone: z.string().refine((v) => EGYPT_MOBILE.test(v.replace(/[\s-]/g, "")), t("errors.phoneInvalid")),
      }),
    [t],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { industry: "", industryOther: "", niche: "", brandName: "", subdomain: initialSubdomain, phone: "" },
  });
  const { isSubmitted } = form.formState;

  const industry = form.watch("industry");
  const industryOther = form.watch("industryOther");
  const niche = form.watch("niche");
  const brandName = form.watch("brandName");
  // Niche chips only for a broad pick (a STORE_INDUSTRIES industry): a catalogue pick is already specific.
  const niches = nicheOptions[industry] ?? [];

  useEffect(() => {
    const address = addressFromBrandName(brandName, form.getValues("subdomain"), lastFilled.current);
    if (address === null) return;
    lastFilled.current = address;
    form.setValue("subdomain", address, { shouldValidate: isSubmitted });
    // Only typing the name drives it: an address the seller clears stays clear.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandName]);

  // A new step starts at its top, with the focus on what comes first.
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    window.scrollTo({ top: 0 });
    if (step === "store") form.setFocus("brandName");
    else industryTitle.current?.focus({ preventScroll: true });
  }, [step, form]);

  const toStoreStep = async () => {
    if (await form.trigger("industry")) setStep("store");
  };

  const showError = (error: SignupErrorKey) => {
    const field = ERROR_FIELD[error];
    if (field) form.setError(field, { message: t(`errors.${error}`) });
    else setFormError(error);
    if (field === "industry") setStep("industry");
    toast.error(t(`errors.${error}`));
  };

  const onSubmit = (values: FormValues) => {
    if (!available) {
      form.setError("subdomain", { message: t("errors.invalidSubdomain") });
      return;
    }
    setFormError(null);
    startTransition(async () => {
      const result = await createStoreForCurrentUser({
        brandName: values.brandName,
        subdomain: values.subdomain,
        phone: values.phone,
        industry: values.industry,
        industryOther: values.industryOther,
        // Optional: "Something else" and no pick save no niche.
        niche: values.niche && values.niche !== NICHE_OTHER ? values.niche : null,
      });
      if (result.status === "done") {
        toast.success(t("created", { url: result.storeUrl.replace(/^https?:\/\//, "") }));
        router.replace(withQuery(afterSignup ?? "/", { welcome: "1", signup: result.signup }));
        router.refresh();
      } else if (result.status === "error") {
        showError(result.error);
      }
    });
  };

  const stepClass = (own: Step, from: string) =>
    cn("flex animate-in flex-col gap-5 duration-300 fade-in motion-reduce:animate-none", from, step !== own && "hidden");

  return (
    <AuthShell steady>
      <SignupProgress step={step === "industry" ? 2 : 3} />
      <Form {...form}>
        {/* Outside the <form>: Enter here never submits the store. */}
        <div className={stepClass("industry", "ltr:slide-in-from-left-4 rtl:slide-in-from-right-4")}>
          <AuthHeading title={t("industrySearch")} titleRef={industryTitle} />
          <FormField
            control={form.control}
            name="industry"
            render={({ field }) => (
              <FormItem className="grid-cols-[minmax(0,1fr)] gap-0">
                <IndustryPicker
                  locale={locale}
                  disabled={isPending}
                  value={{ industry: field.value, industryOther }}
                  onPick={(next) => {
                    // Another industry has other niches: start again.
                    if (next.industry !== field.value) form.setValue("niche", "");
                    form.setValue("industryOther", next.industryOther);
                    form.setValue("industry", next.industry, { shouldValidate: true });
                  }}
                  onNotAllowed={() => form.setError("industry", { message: t("errors.industryNotAllowed") })}
                />
                <FormMessage className="mt-1.5 text-xs font-semibold" />
              </FormItem>
            )}
          />
          {niches.length > 0 && (
            <div key={industry} className="flex animate-in flex-col gap-2 duration-300 fade-in motion-reduce:animate-none">
              <p className="text-[13px] font-bold text-(--s-text)" id="signup-niche">
                {t("niche")}
              </p>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby="signup-niche">
                {[
                  ...niches.map((option) => ({ id: option.id, label: option.name })),
                  { id: NICHE_OTHER, label: t("nicheOther") },
                ].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={niche === option.id}
                    disabled={isPending}
                    onClick={() => form.setValue("niche", option.id)}
                    className={cn(
                      "inline-flex h-9 cursor-pointer items-center rounded-full border border-(--s-field) bg-(--s-surface) px-3.5 text-[13px] font-semibold text-(--s-muted) transition-colors duration-150 hover:border-(--tallaby-teal-300) disabled:opacity-50 max-[600px]:h-10",
                      niche === option.id && "border-(--s-solid) bg-(--s-solid) text-(--s-solid-fg)",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <SellerButton type="button" className={PRIMARY_BUTTON} onClick={toStoreStep}>
            {t("continue")}
            <ArrowRight className="size-[18px] rtl:rotate-180" />
          </SellerButton>
          <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[13px] text-(--s-muted)">
            {/* A long address wraps rather than hiding its start; it gets its own direction inside Arabic text. */}
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {t.rich("signedInAs", {
                email: signedInEmail,
                b: (chunks) => (
                  <bdi dir="ltr" className="font-semibold text-(--s-text)">
                    {chunks}
                  </bdi>
                ),
              })}
            </span>
            <button
              type="button"
              className={`${AUTH_LINK} inline-flex min-h-10 shrink-0 items-center gap-1.5 disabled:opacity-50`}
              onClick={() => {
                setSigningOut(true);
                void logout();
              }}
              disabled={isSigningOut}
            >
              {isSigningOut ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4 rtl:rotate-180" />}
              {t("signOut")}
            </button>
          </p>
        </div>

        <form
          method="post"
          onSubmit={form.handleSubmit(onSubmit)}
          className={stepClass("store", "ltr:slide-in-from-right-4 rtl:slide-in-from-left-4")}
          noValidate
        >
          <AuthHeading title={t("setupTitle")} />
          <div className="flex flex-col gap-4">
            <AuthField
              form={form}
              name="brandName"
              type="text"
              label={t("brandName")}
              placeholder={t("brandNamePlaceholder")}
              autoComplete="organization"
              disabled={isPending}
            />
            <SubdomainField
              form={form}
              name="subdomain"
              check={checkSignupSubdomain}
              onAvailabilityChange={(free) => {
                setAvailable(free);
                // Submitted while the check was still running: the address is fine after all.
                if (free) form.clearErrors("subdomain");
              }}
              disabled={isPending}
              hideHint
              className="h-[50px] rounded-[14px] border-[1.5px] border-(--s-field) bg-(--s-surface) shadow-none focus-within:border-(--s-primary) focus-within:shadow-[0_0_0_4px_var(--s-focus-soft)] focus-within:ring-0 aria-invalid:border-destructive max-[480px]:h-[52px]"
              inputClassName="px-3.5 text-[15px] text-(--s-text) placeholder:text-(--s-placeholder) md:text-[15px]"
              labelClassName="text-[13px] font-bold text-(--s-text)"
            />
            <AuthField
              form={form}
              name="phone"
              type="tel"
              label={t("phone")}
              placeholder={t("phonePlaceholder")}
              description={t("phoneHint")}
              autoComplete="tel"
              disabled={isPending}
            />
          </div>
          {formError && (
            <div role="alert">
              <Note tone="danger" icon={AlertCircle}>
                {t(`errors.${formError}`)}
              </Note>
            </div>
          )}
          <div className="flex gap-2.5">
            <SellerButton
              type="button"
              variant="outline"
              className="size-[52px] shrink-0 p-0 [&_svg]:size-[18px]"
              onClick={() => setStep("industry")}
              disabled={isPending}
              aria-label={t("back")}
            >
              <ArrowLeft className="rtl:rotate-180" />
            </SellerButton>
            <SellerButton type="submit" className={cn(PRIMARY_BUTTON, "min-w-0 flex-1")} disabled={isPending}>
              {isPending && <Loader2 className="size-[18px] animate-spin" />}
              {t("submit")}
            </SellerButton>
          </div>
        </form>
      </Form>
    </AuthShell>
  );
}
