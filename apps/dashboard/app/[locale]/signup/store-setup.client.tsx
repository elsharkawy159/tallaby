"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertCircle, Loader2, LogOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { z } from "zod";

import type { PhoneCountry } from "@workspace/lib/sellers/phone";
import { Form, FormField, FormItem, FormMessage } from "@workspace/ui/components/form";

import { logoutWithDevice } from "@/lib/auth/logout-with-device.client";
import { ChoiceCheck, Note, SellerButton } from "@/components/seller-ui";
import { SubdomainField } from "@/components/stores/subdomain-field.client";
import { AuthField } from "../login/auth-field.client";
import { AuthShell } from "../login/auth-shell.client";
import { AUTH_LINK, AuthHeading, PRIMARY_BUTTON } from "../login/auth-ui";
import { IndustryPicker } from "./industry-picker.client";
import { PhoneField } from "./phone-field.client";
import { addressFromBrandName } from "./signup-address.lib";
import type { SignupErrorKey, StoreLanguage } from "./signup.dto";
import { SignupProgress } from "./signup-progress.client";
import { checkSignupSubdomain, createStoreForCurrentUser } from "./signup.server";

/** Each language in its own name, whatever the page's language. */
const LANGUAGES: { id: StoreLanguage; label: string }[] = [
  { id: "ar", label: "العربية" },
  { id: "en", label: "English" },
];

type FormValues = {
  brandName: string;
  subdomain: string;
  phone: string;
  /** A catalogue industry id, or `OTHER_INDUSTRY_ID` for the seller's own words. */
  industry: string;
  /** The seller's own words (the «Use "…"» row of the industry list). */
  industryOther: string;
  defaultLocale: StoreLanguage;
};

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
 * Signup once signed in, without a store yet: the store's name, link, phone,
 * industry and language in one form (owner, 2026-12-03). The server then sends
 * the seller to the home.
 */
export function StoreSetup({
  signedInEmail,
  initialError,
  initialSubdomain = "",
  afterSignup = null,
  phoneCountry = "EG",
}: {
  signedInEmail: string;
  initialError: SignupErrorKey | null;
  /** The address claimed on tallaby.com, if any: the store name never overwrites it. */
  initialSubdomain?: string;
  /** Where to go after signup, when the seller came for it. */
  afterSignup?: string | null;
  /** The visitor's country, for the phone field. */
  phoneCountry?: PhoneCountry;
}) {
  const t = useTranslations("signup");
  const locale = useLocale();
  const [isPending, startTransition] = useTransition();
  const [isSigningOut, setSigningOut] = useState(false);
  const [available, setAvailable] = useState(false);
  // Stays on the page beside the button, as well as the toast: these name no field.
  const [formError, setFormError] = useState<SignupErrorKey | null>(null);
  const lastFilled = useRef("");

  useEffect(() => {
    if (initialError) toast.error(t(`errors.${initialError}`));
  }, [initialError, t]);

  const schema = useMemo(
    () =>
      z.object({
        // Same limits as the server's storeNameSchema.
        brandName: z.string().trim().min(2, t("errors.brandNameInvalid")).max(80, t("errors.brandNameInvalid")),
        subdomain: z.string().trim().min(3, t("tooShort")).max(32, t("tooLong")),
        // PhoneField gives "" until the number is valid.
        phone: z.string().min(1, t("errors.phoneInvalid")),
        industry: z.string().min(1, t("errors.industryRequired")),
        // The picker checks the typed words (length, blocklist); the server checks again.
        industryOther: z.string().max(60),
        defaultLocale: z.enum(["ar", "en"]),
      }),
    [t],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      brandName: "",
      subdomain: initialSubdomain,
      phone: "",
      industry: "",
      industryOther: "",
      defaultLocale: locale === "en" ? "en" : "ar",
    },
  });
  const { isSubmitted } = form.formState;

  const industryOther = form.watch("industryOther");
  const brandName = form.watch("brandName");
  const defaultLocale = form.watch("defaultLocale");

  useEffect(() => {
    const address = addressFromBrandName(brandName, form.getValues("subdomain"), lastFilled.current);
    if (address === null) return;
    lastFilled.current = address;
    form.setValue("subdomain", address, { shouldValidate: isSubmitted });
    // Only typing the name drives it: an address the seller clears stays clear.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandName]);

  const onSubmit = (values: FormValues) => {
    if (!available) {
      form.setError("subdomain", { message: t("errors.invalidSubdomain") });
      return;
    }
    setFormError(null);
    startTransition(async () => {
      // Answers only with an error: once the store exists the server redirects.
      const result = await createStoreForCurrentUser(values, afterSignup);
      if (result?.status !== "error") return;
      const field = ERROR_FIELD[result.error];
      if (field) form.setError(field, { message: t(`errors.${result.error}`) });
      else setFormError(result.error);
      toast.error(t(`errors.${result.error}`));
    });
  };

  return (
    <AuthShell steady>
      <SignupProgress step={2} />
      <AuthHeading title={t("setupTitle")} />
      <Form {...form}>
        <form method="post" onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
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
            <PhoneField
              form={form}
              name="phone"
              label={t("phone")}
              description={t("phoneHint")}
              defaultCountry={phoneCountry}
              disabled={isPending}
            />
            <FormField
              control={form.control}
              name="industry"
              render={({ field }) => (
                <FormItem className="grid-cols-[minmax(0,1fr)] gap-1.5">
                  <IndustryPicker
                    locale={locale}
                    disabled={isPending}
                    value={{ industry: field.value, industryOther }}
                    onPick={(next) => {
                      form.setValue("industryOther", next.industryOther);
                      form.setValue("industry", next.industry, { shouldValidate: true });
                    }}
                    onNotAllowed={() => form.setError("industry", { message: t("errors.industryNotAllowed") })}
                  />
                  <FormMessage className="text-xs font-semibold" />
                </FormItem>
              )}
            />
            <fieldset disabled={isPending} className="min-w-0 disabled:opacity-60">
              <legend className="mb-1.5 text-[13px] font-bold text-(--s-text)">{t("storeLanguage")}</legend>
              <div className="grid grid-cols-2 gap-2.5">
                {LANGUAGES.map(({ id, label }) => (
                  <label
                    key={id}
                    lang={id}
                    className="relative grid h-[50px] cursor-pointer place-items-center rounded-[14px] border-[1.5px] border-(--s-field) bg-(--s-surface) text-[15px] font-semibold text-(--s-muted) transition-colors duration-150 hover:border-(--tallaby-teal-300) has-checked:border-(--s-primary) has-checked:bg-(--s-hover) has-checked:text-(--s-ink) has-focus-visible:shadow-[0_0_0_4px_var(--s-focus-soft)] max-[480px]:h-[52px]"
                  >
                    <input type="radio" value={id} className="sr-only" {...form.register("defaultLocale")} />
                    {label}
                    <ChoiceCheck middle selected={defaultLocale === id} />
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          {formError && (
            <div role="alert">
              <Note tone="danger" icon={AlertCircle}>
                {t(`errors.${formError}`)}
              </Note>
            </div>
          )}
          <SellerButton type="submit" className={PRIMARY_BUTTON} disabled={isPending}>
            {isPending && <Loader2 className="size-[18px] animate-spin" />}
            {t("submit")}
          </SellerButton>
        </form>
      </Form>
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
            void logoutWithDevice();
          }}
          disabled={isSigningOut}
        >
          {isSigningOut ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4 rtl:rotate-180" />}
          {t("signOut")}
        </button>
      </p>
    </AuthShell>
  );
}
