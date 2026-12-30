"use client";

import { useEffect, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { z } from "zod";
import { Link, useRouter } from "@/i18n/navigation";
import { Banknote, Headphones, Languages, Palette, Store, TriangleAlert, X } from "lucide-react";
import { DEFAULT_CAPABLE_LANGUAGES, STORE_LANGUAGE_CODES, languageName, type StoreLanguage } from "@workspace/lib/i18n/store-languages";
import {
  CURRENCY_LABELS,
  REGIONAL_CURRENCY_CODES,
  STORE_CURRENCIES,
  STORE_CURRENCY_CODES,
  currencyLabelHtml,
  formatPrice,
  isCurrencyLabelFor,
  isStoreCurrency,
  type StoreCurrency,
} from "@workspace/lib";
import { STORE_ADDRESS_MAX } from "@workspace/lib/stores/address";
import { formatPhone } from "@workspace/store-sections/social";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select";
import {
  CheckRow,
  Field,
  FieldRow,
  Note,
  OptionCard,
  OptionCards,
  SaveBar,
  SectionCard,
  StatusBadge,
  TextArea,
  TextInput,
  TwoColumns,
  fieldClass,
} from "@/components/seller-ui";
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard";
import { BannerField, LogoField } from "@/components/stores/brand-image-fields.client";
import { IndustryNichePicker } from "@/components/stores/industry-niche-picker.client";
import { findIndustry } from "@/lib/stores/industries.lib";
import type { NicheChoices } from "@/lib/stores/niche-choices.lib";
import { cn } from "@/lib/utils";
import { StoreAddressFields, type CountryOption } from "./address-fields.client";
import { CustomerPreview } from "./customer-preview.client";
import { StoreCatalogSections, useStoreCatalog, type StoreCatalogProps } from "./catalog.client";
import { saveStoreGeneral } from "./store-settings.server";
import { BusinessNameField, useBusinessName } from "./business-name.client";
import { PoliciesCard, usePolicies, type PolicyTexts } from "./policies.client";
import { StoreSocialLinksField, useStoreSocialLinks } from "./social-links.client";
import { StoreShopFiltersCard, useStoreShopFilters } from "./shop-filters.client";
import { StoreShowSkuCard, useStoreShowSku } from "./show-sku.client";
import type { ShopFiltersSetting } from "@workspace/lib/stores/shop-filters";
import type { SocialRow } from "../website/social/social.dto";
import { toGeneralPatch, type StoreGeneralFormValues } from "./store-settings.dto";

const DESCRIPTION_MAX = 2000;
const APP_LANGUAGES: readonly StoreLanguage[] = DEFAULT_CAPABLE_LANGUAGES;
const INTERNATIONAL_CURRENCY_CODES = STORE_CURRENCY_CODES.filter((c) => !REGIONAL_CURRENCY_CODES.includes(c));

export function StoreGeneralForm({
  storeId,
  initial,
  nicheOptions,
  readOnly,
  bannerInSettings,
  preview,
  countries,
  catalog: catalogProps,
  social: socialInitial,
  languageStatus,
  shopFilters: shopFiltersInitial,
  showSku: showSkuInitial,
  account,
}: {
  /** The owner's account fields shown here, the same under every store; null for a team member. */
  account: { businessName: string; policies: PolicyTexts } | null;
  /** Every social platform's row (Website › Social media's list), saved with the same button. */
  social: SocialRow[];
  /** Whether each extra language's shared storefront words are ready (F-144a); missing = getting ready. */
  languageStatus: Partial<Record<StoreLanguage, "preparing" | "ready">>;
  /** Products page filters layout (F-154e), saved with the same button. */
  shopFilters: ShopFiltersSetting;
  /** Product code on the product pages (F-173), saved with the same button. */
  showSku: boolean;
  storeId: string;
  initial: StoreGeneralFormValues;
  /** Each industry's niche chips, in the page's language (owner, 2026-11-15). */
  nicheOptions: NicheChoices;
  readOnly: boolean;
  /** The banner is edited here; false when Website › Design owns it. The logo is always here. */
  bannerInSettings: boolean;
  /** What "How customers see you" shows besides the form's own values. */
  preview: { host: string; faviconUrl: string | null; shareImageUrl: string | null };
  /** Every country, in the page's language, for the address. */
  countries: CountryOption[];
  /** Which of the seller's products this store shows (D24); saved with the same button. */
  catalog: StoreCatalogProps;
}) {
  const t = useTranslations("storeSettings");
  const tCommon = useTranslations("common");
  const tSetup = useTranslations("storeSetup");
  const uiLocale = useLocale();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const schema = z
    .object({
      name: z.string().trim().min(2, t("errors.nameTooShort")).max(80, t("errors.nameTooLong")),
      description: z.string().max(DESCRIPTION_MAX),
      storeCategory: z.string().max(80),
      storeCategoryAr: z.string().max(80),
      niche: z.string(),
      logoUrl: z.string(),
      bannerUrl: z.string(),
      phone: z.string().refine((v) => !v.trim() || formatPhone(v) !== null, t("errors.phoneInvalid")),
      whatsapp: z.string().refine((v) => !v.trim() || formatPhone(v) !== null, t("errors.phoneInvalid")),
      email: z.string().refine((v) => !v.trim() || z.email().safeParse(v.trim()).success, t("errors.emailInvalid")),
      address: z.object({
        line: z.string().max(STORE_ADDRESS_MAX.line),
        apartment: z.string().max(STORE_ADDRESS_MAX.apartment),
        city: z.string().max(STORE_ADDRESS_MAX.city),
        state: z.string().max(STORE_ADDRESS_MAX.state),
        postalCode: z.string().max(STORE_ADDRESS_MAX.postalCode),
        country: z.string(),
      }),
      defaultLocale: z.enum(["ar", "en"]),
      supportedLocales: z.array(z.enum(STORE_LANGUAGE_CODES)).min(1, t("errors.localeRequired")),
      currency: z.enum(STORE_CURRENCY_CODES),
      currencyLabel: z.enum(CURRENCY_LABELS),
    })
    .refine((v) => v.supportedLocales.includes(v.defaultLocale), {
      message: t("errors.defaultLocaleNotSupported"),
      path: ["defaultLocale"],
    })
    .refine((v) => isCurrencyLabelFor(v.currency, v.currencyLabel), { message: t("errors.invalidInput"), path: ["currencyLabel"] });

  const form = useForm<StoreGeneralFormValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const { errors } = form.formState;
  const name = useWatch({ control: form.control, name: "name" });
  const description = useWatch({ control: form.control, name: "description" });
  const logoUrl = useWatch({ control: form.control, name: "logoUrl" });
  const [categoryEn, categoryAr] = useWatch({ control: form.control, name: ["storeCategory", "storeCategoryAr"] });
  const phone = useWatch({ control: form.control, name: "phone" });
  const industry = findIndustry({ en: categoryEn, ar: categoryAr });
  const niche = useWatch({ control: form.control, name: "niche" });
  const niches = industry ? (nicheOptions[industry.id] ?? []) : [];
  const currency = useWatch({ control: form.control, name: "currency" });
  const catalog = useStoreCatalog(storeId, catalogProps);
  const social = useStoreSocialLinks(storeId, socialInitial);
  const shopFilters = useStoreShopFilters(storeId, shopFiltersInitial);
  const showSku = useStoreShowSku(storeId, showSkuInitial);
  const businessName = useBusinessName(account?.businessName ?? null);
  const policies = usePolicies(account?.policies ?? null);
  const disabled = readOnly || isPending;
  const dirty = form.formState.isDirty || businessName.dirty || policies.dirty || catalog.dirty || social.dirty || shopFilters.dirty || showSku.dirty;
  useUnsavedChangesGuard(dirty && !readOnly, tCommon("unsavedChanges"));

  // "Same as the phone": the WhatsApp number follows the phone while it is on.
  const [whatsappSame, setWhatsappSame] = useState(Boolean(initial.phone) && initial.phone === initial.whatsapp);
  useEffect(() => {
    if (whatsappSame && form.getValues("whatsapp") !== phone) {
      form.setValue("whatsapp", phone, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
    }
  }, [whatsappSame, phone, form]);

  const onSubmit = (values: StoreGeneralFormValues) =>
    startTransition(async () => {
      const catalogInvalid = catalog.validate() ?? social.validate() ?? businessName.validate();
      if (catalogInvalid) {
        toast.error(catalogInvalid);
        return;
      }
      // Social links first: updateStoreSettings re-reads contact, so it keeps them.
      const socialError = await social.save();
      if (socialError) {
        toast.error(socialError);
        return;
      }
      // A new default language moves the website drafts to it (stores/server.ts): say what to do next.
      const localeChanged = Boolean(form.formState.dirtyFields.defaultLocale);
      if (form.formState.isDirty) {
        const result = await saveStoreGeneral(storeId, toGeneralPatch(values, { logo: Boolean(form.formState.dirtyFields.logoUrl), banner: bannerInSettings }));
        if (!result.success) {
          toast.error(t(`errors.${result.error}`));
          return;
        }
        form.reset(values);
      }
      const catalogError = (await catalog.save()) ?? (await shopFilters.save()) ?? (await showSku.save()) ?? (await businessName.save()) ?? (await policies.save());
      if (catalogError) toast.error(catalogError);
      else if (localeChanged) toast.success(t("savedLocaleChanged"), { duration: 12_000 });
      else toast.success(t("saved"));
      router.refresh();
    });

  const discard = () => {
    form.reset();
    catalog.reset();
    social.reset();
    shopFilters.reset();
    showSku.reset();
    businessName.reset();
    policies.reset();
    setWhatsappSame(Boolean(initial.phone) && initial.phone === initial.whatsapp);
  };

  const text = (
    field: "name" | "storeCategoryAr" | "storeCategory" | "phone" | "whatsapp" | "email",
    label: string,
    opts: { placeholder?: string; dir?: "ltr"; type?: string; locked?: boolean } = {},
  ) => (
    <Field label={label} htmlFor={`store-${field}`} error={errors[field]?.message}>
      <TextInput
        id={`store-${field}`}
        disabled={disabled}
        readOnly={opts.locked}
        placeholder={opts.placeholder}
        type={opts.type}
        dir={opts.dir}
        aria-invalid={errors[field] ? true : undefined}
        className={cn(opts.dir === "ltr" && "font-montserrat rtl:text-end", opts.locked && "bg-(--s-surface-2) text-(--s-muted)")}
        {...form.register(field)}
      />
    </Field>
  );

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
      {readOnly && <Note tone="amber">{t("readOnly")}</Note>}

      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-start gap-4 max-[860px]:grid-cols-1">
        <SectionCard id="identity" icon={Store} title={t("identity.title")} description={t("identity.description")}>
          <Controller
            control={form.control}
            name="logoUrl"
            render={({ field }) => <LogoField value={field.value} onChange={field.onChange} name={name} disabled={disabled} websiteStoreId={storeId} />}
          />
          {text("name", t("fields.name"), { placeholder: t("fields.namePlaceholder") })}
          <Field
            label={t("fields.description")}
            htmlFor="store-description"
            hint={
              <bdi dir="ltr" className="font-montserrat tabular-nums">
                {description.length}/{DESCRIPTION_MAX}
              </bdi>
            }
            error={errors.description?.message}
          >
            <TextArea
              id="store-description"
              maxLength={DESCRIPTION_MAX}
              disabled={disabled}
              placeholder={t("fields.descriptionPlaceholder")}
              {...form.register("description")}
            />
          </Field>
          <IndustryNichePicker
            industryId={industry?.id ?? null}
            nicheId={niche}
            niches={niches}
            disabled={disabled}
            variant="select"
            onIndustryChange={(option) => {
              // Another industry has other niches: the niche starts again.
              if (industry?.id !== option.id) form.setValue("niche", "", { shouldDirty: true });
              form.setValue("storeCategory", option.en, { shouldDirty: true });
              form.setValue("storeCategoryAr", option.ar, { shouldDirty: true });
            }}
            onNicheChange={(id) => form.setValue("niche", id, { shouldDirty: true })}
          />
          <FieldRow>
            {text("storeCategoryAr", t("fields.categoryAr"), { placeholder: t("fields.categoryArPlaceholder") })}
            {text("storeCategory", t("fields.categoryEn"), { placeholder: t("fields.categoryEnPlaceholder"), dir: "ltr" })}
          </FieldRow>
          {bannerInSettings ? (
            <Controller
              control={form.control}
              name="bannerUrl"
              render={({ field }) => <BannerField value={field.value} onChange={field.onChange} disabled={disabled} />}
            />
          ) : (
            <Note icon={Palette}>
              <Link href={`/stores/${storeId}/website/design#brand`} className="inline-flex min-h-6 items-center text-(--s-link) max-[600px]:min-h-10">
                {t("identity.designLink")}
              </Link>
            </Note>
          )}
        </SectionCard>

        <CustomerPreview {...preview} name={name} description={description} logoUrl={logoUrl} />
      </div>

      <SectionCard id="contact" icon={Headphones} title={t("contact.title")} description={t("contact.description")}>
        <FieldRow>
          {text("email", t("fields.email"), { placeholder: "store@example.com", dir: "ltr", type: "email" })}
          {text("phone", t("fields.phone"), { placeholder: "01xxxxxxxxx", dir: "ltr", type: "tel" })}
        </FieldRow>
        <FieldRow>
          <div className="flex flex-col gap-2">
            {text("whatsapp", t("fields.whatsapp"), { placeholder: "01xxxxxxxxx", dir: "ltr", type: "tel", locked: whatsappSame })}
            <CheckRow
              label={tSetup("whatsappSame")}
              checked={whatsappSame}
              disabled={disabled}
              className="max-[600px]:min-h-10 max-[600px]:items-center"
              onChange={(event) => setWhatsappSame(event.target.checked)}
            />
          </div>
        </FieldRow>
        <p className="text-pretty text-xs text-(--s-faint)">{t("contact.hint")}</p>
        <BusinessNameField name={businessName} disabled={disabled} />
        <StoreAddressFields register={form.register} errors={errors.address} countries={countries} disabled={disabled} />
        <div id="social" className="scroll-mt-24 border-t border-(--s-line-soft) pt-4">
          <StoreSocialLinksField social={social} disabled={disabled} />
        </div>
      </SectionCard>

      <TwoColumns>
        <SectionCard id="languages" icon={Languages} title={t("languages.title")} description={t("languages.description")}>
          <Controller
            control={form.control}
            name="supportedLocales"
            render={({ field }) => (
              <Field label={t("fields.supportedLocales")} error={errors.supportedLocales?.message}>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  {(["ar", "en"] as const).map((locale) => (
                    <CheckRow
                      key={locale}
                      label={t(`locales.${locale}`)}
                      checked={field.value.includes(locale)}
                      disabled={disabled}
                      className="max-[600px]:min-h-10 max-[600px]:items-center"
                      onChange={(event) =>
                        field.onChange(event.target.checked ? [...new Set([...field.value, locale])] : field.value.filter((l) => l !== locale))
                      }
                    />
                  ))}
                </div>
                {/* Extra languages already on the store (F-144a): shown and removable; adding one comes with F-144b. */}
                {field.value.some((code) => !APP_LANGUAGES.includes(code)) && (
                  <div className="mt-3 flex flex-col gap-2">
                    <span className="text-xs font-semibold text-(--s-subtle)">{t("languages.other")}</span>
                    <div className="flex flex-wrap gap-2">
                      {field.value
                        .filter((code) => !APP_LANGUAGES.includes(code))
                        .map((code) => {
                          const name = languageName(code);
                          const ready = languageStatus[code] === "ready";
                          return (
                            <span
                              key={code}
                              className="inline-flex h-(--s-h-sm) items-center gap-2 rounded-full border border-(--s-field) bg-(--s-surface) ps-3.5 pe-1.5 text-[13px] font-semibold text-(--s-text) max-[600px]:h-10"
                            >
                              <span lang={code}>{name}</span>
                              <StatusBadge tone={ready ? "success" : "warning"}>{t(ready ? "languages.ready" : "languages.preparing")}</StatusBadge>
                              <button
                                type="button"
                                disabled={disabled}
                                aria-label={t("languages.remove", { language: name })}
                                onClick={() => field.onChange(field.value.filter((l) => l !== code))}
                                className="grid size-7 cursor-pointer place-items-center rounded-full text-(--s-muted) hover:bg-(--s-fill) disabled:cursor-not-allowed disabled:opacity-50 max-[600px]:size-8"
                              >
                                <X className="size-3.5" aria-hidden />
                              </button>
                            </span>
                          );
                        })}
                    </div>
                  </div>
                )}
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="defaultLocale"
            render={({ field }) => (
              <Field label={t("fields.defaultLocale")} error={errors.defaultLocale?.message}>
                <OptionCards className="grid-cols-2">
                  {(["ar", "en"] as const).map((locale) => (
                    <OptionCard
                      key={locale}
                      name="default-locale"
                      title={t(`locales.${locale}`)}
                      checked={field.value === locale}
                      disabled={disabled}
                      onChange={() => field.onChange(locale)}
                    />
                  ))}
                </OptionCards>
              </Field>
            )}
          />
        </SectionCard>

        <SectionCard id="currency" icon={Banknote} title={t("currency.title")} description={t("currency.description")}>
          <Controller
            control={form.control}
            name="currency"
            render={({ field }) => (
              <Field label={t("currency.currency")} htmlFor="store-currency" error={errors.currency?.message}>
                <Select
                  value={field.value}
                  disabled={disabled}
                  onValueChange={(value) => {
                    if (!isStoreCurrency(value)) return;
                    field.onChange(value);
                    // A new currency starts on its first symbol; the seller can pick another.
                    form.setValue("currencyLabel", STORE_CURRENCIES[value][0], { shouldDirty: true });
                  }}
                >
                  <SelectTrigger id="store-currency" className={cn(fieldClass, "!h-(--s-h-field)")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(
                      [
                        ["regional", REGIONAL_CURRENCY_CODES],
                        ["international", INTERNATIONAL_CURRENCY_CODES],
                      ] as const
                    ).map(([group, codes], index) => (
                      <SelectGroup key={group}>
                        {index > 0 && <SelectSeparator />}
                        <SelectLabel>{t(`currency.groups.${group}`)}</SelectLabel>
                        {codes.map((code: StoreCurrency) => (
                          <SelectItem key={code} value={code}>
                            <span dir="ltr" className="w-9 font-mono text-xs text-muted-foreground">
                              {code}
                            </span>
                            {t(`currency.names.${code}`)}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="currencyLabel"
            render={({ field }) => (
              <Field label={t("currency.symbol")} error={errors.currencyLabel?.message}>
                <OptionCards className="grid-cols-[repeat(auto-fit,minmax(min(100%,120px),1fr))]">
                  {STORE_CURRENCIES[currency].map((label) => (
                    <OptionCard
                      key={label}
                      name="currency-label"
                      checked={field.value === label}
                      disabled={disabled}
                      onChange={() => field.onChange(label)}
                      // Fixed list, never free text; one label is an icon.
                      title={<span dangerouslySetInnerHTML={{ __html: currencyLabelHtml(label, uiLocale) }} />}
                      description={<span dangerouslySetInnerHTML={{ __html: formatPrice(300, uiLocale, "sm", label) }} />}
                    />
                  ))}
                </OptionCards>
              </Field>
            )}
          />
          {currency !== initial.currency && (
            // Said where the change happens: the numbers stay, only their meaning changes.
            <Note tone="amber" icon={TriangleAlert}>
              <span role="alert">{t("currency.changeWarning", { from: initial.currency, to: currency })}</span>
            </Note>
          )}
          <p className="text-pretty text-xs text-(--s-faint)">{t("currency.hint")}</p>
        </SectionCard>
      </TwoColumns>

      <StoreCatalogSections money={{ currency: initial.currency }} catalog={catalog} products={catalogProps.products} maxProducts={catalogProps.maxProducts} disabled={disabled} />

      <StoreShopFiltersCard filters={shopFilters} disabled={disabled} />

      <StoreShowSkuCard showSku={showSku} disabled={disabled} />

      <PoliciesCard policies={policies} disabled={disabled} />

      {!readOnly && <SaveBar dirty={dirty} saving={isPending} onDiscard={discard} />}
    </form>
  );
}
