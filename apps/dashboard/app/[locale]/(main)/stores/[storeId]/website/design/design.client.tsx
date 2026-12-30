"use client";

import { useEffect, useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, LoaderCircle, Monitor, RotateCcw, Save, Smartphone, UploadCloud, type LucideIcon } from "lucide-react";
import type { DesignSystem, SectionInstance, SiteLocale } from "@workspace/store-sections";
import type { StoreLoadingScreen } from "@workspace/lib/stores/loading-screen";
import {
  EN_FONT_PAIRINGS,
  FONT_PAIRINGS,
  SAME_AS_ARABIC_PAIRING,
  findEnglishFontPairing,
  findFontPairing,
  storeFontFamily,
} from "@workspace/store-sections/fonts";
import type { ChromeFiles } from "@workspace/store-sections/config";
import type { StoreProfile } from "@workspace/store-sections/render";
import { ChoiceCheck, IconButton, Note, PageHeader, PageTabs, SectionSelect, Segmented, SellerButton, SellerCard } from "@/components/seller-ui";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { FaviconField, LogoField } from "@/components/stores/brand-image-fields.client";
import { cn } from "@/lib/utils";
import { publish, saveDesignSystem, saveDraft } from "@/app/[locale]/(builder)/stores/[storeId]/editor/server/editor.server";
import { requestWelcomeGiftCheck } from "@/components/layout/welcome-gift.lib";
import { TOP_UP_TO_GO_ONLINE_HREF } from "@/lib/billing/top-up-to-go-online.lib";
import { usePublishNeedsProductToast } from "@/lib/stores/publish-needs-product.client";
import { saveStoreGeneral } from "../../settings/store-settings.server";
import { StoreSitePreview, type PreviewCatalog, type PreviewDevice } from "../_components/site-preview.client";
import {
  COLOR_FIELDS,
  PALETTE_PRESETS,
  RADIUS_OPTIONS,
  SPACING_OPTIONS,
  WIDTH_OPTIONS,
  applyPreset,
  isHexColor,
  matchPreset,
  setToken,
  type ColorKey,
} from "./design.lib";
import { DESIGN_SECTIONS as SECTIONS, designSectionFromHash, type DesignSectionId as SectionId } from "./design-sections.lib";
import { HeroBannerList } from "./hero-banners.client";
import { applyHeroBanners, isHeroBannerVideo, type HeroBanners } from "@workspace/store-sections/hero-banners";
import { saveHeroBanners } from "./hero-banners.server";
import { LoadingScreenSettings } from "./loading-screen.client";

type Brand = { logoUrl: string; faviconUrl: string; bannerUrl: string };

/**
 * The home page draft whose hero photos the banner list edits (null: no hero
 * photos). `banners`: the list the page opens with, the saved Design banners
 * (`stores.settings.heroBanners`) when set, else the hero's own photos.
 */
export type HeroBannersDraft = { hero: HeroBanners; banners: string[]; pageId: string; version: number; content: { sections: SectionInstance[] } };

/** Custom colors in two groups: the brand's own, then backgrounds and text. */
const COLOR_GROUPS: readonly { id: "brand" | "surfaces"; keys: readonly ColorKey[] }[] = [
  { id: "brand", keys: ["primary", "accent", "secondary"] },
  { id: "surfaces", keys: ["background", "foreground", "muted", "border"] },
];

/** Selected look of the design's choice cards (`.pal`, `.fo`, `.chc`). */
const CHOICE =
  "relative cursor-pointer rounded-2xl border-[1.5px] border-(--s-field) bg-(--s-surface) transition-[border-color,background-color,box-shadow] duration-150 hover:border-(--s-outline) disabled:cursor-not-allowed disabled:opacity-50 aria-checked:border-(--s-primary) aria-checked:bg-(--s-tint) aria-checked:shadow-[0_0_0_3px_var(--s-focus-soft)]";

const LABEL = "text-(length:--s-fs-md) font-bold text-(--s-text)";

export function DesignSystemEditor({
  storeId,
  readOnly,
  initial,
  store,
  defaultLocale,
  catalog,
  preview,
  heroBanners,
  fontClassName,
  translated = false,
  topLoader,
}: {
  /** The top loader's settings (saved at once), under the loading screen's. */
  topLoader: React.ReactNode;
  storeId: string;
  readOnly: boolean;
  /** `loadingScreen`: Website › Design › Loading screen (F-96), saved at once in the store settings. */
  initial: { designSystem: DesignSystem; version: number; brand: Brand; loadingScreen: StoreLoadingScreen };
  store: StoreProfile;
  defaultLocale: SiteLocale;
  catalog: PreviewCatalog;
  /** The store's draft home page, header and footer. */
  preview: { sections: SectionInstance[]; header: SectionInstance | null; footer: SectionInstance | null; theme: ChromeFiles | null };
  heroBanners: HeroBannersDraft | null;
  fontClassName: string;
  /** The store has more than one language (the preview header shows its language switcher). */
  translated?: boolean;
}) {
  const t = useTranslations("websiteDesign");
  const router = useRouter();
  const needsProduct = usePublishNeedsProductToast(storeId);
  const [tab, setTab] = useState<SectionId>("brand");
  const [ds, setDs] = useState(initial.designSystem);
  const [savedDs, setSavedDs] = useState(JSON.stringify(initial.designSystem));
  const [version, setVersion] = useState(initial.version);
  const [conflict, setConflict] = useState(false);
  const [brand, setBrand] = useState(initial.brand);
  const [savedBrand, setSavedBrand] = useState(JSON.stringify(initial.brand));
  const [device, setDevice] = useState<PreviewDevice>("mobile");
  const [previewLocale, setPreviewLocale] = useState<SiteLocale>(defaultLocale);
  const [saving, startSaving] = useTransition();
  const [publishing, startPublishing] = useTransition();
  const [savingBrand, startSavingBrand] = useTransition();
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [banners, setBanners] = useState(heroBanners?.banners ?? []);
  const [savedBanners, setSavedBanners] = useState(JSON.stringify(heroBanners?.banners ?? []));
  const [homeVersion, setHomeVersion] = useState(heroBanners?.version ?? 0);

  // An old link to a section of this page opens its tab.
  useEffect(() => {
    const section = designSectionFromHash(window.location.hash);
    if (section) setTab(section);
  }, []);

  const dirty = JSON.stringify(ds) !== savedDs;
  const bannersDirty = JSON.stringify(banners) !== savedBanners;
  const brandDirty = JSON.stringify(brand) !== savedBrand || bannersDirty;
  const disabled = readOnly || saving || publishing;
  const preset = matchPreset(ds.colors);
  const pairing = findFontPairing(ds.typography);
  const enPairing = findEnglishFontPairing(ds.typography);
  // Fonts › Arabic / English: opens on the store's default language.
  const [fontLocale, setFontLocale] = useState<SiteLocale>(defaultLocale);
  const englishOn = translated || defaultLocale === "en";

  // Closing the tab with unsaved work warns, as the SaveBar does on other pages.
  useEffect(() => {
    if (!dirty && !brandDirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, brandDirty]);

  const previewStore = useMemo<StoreProfile>(
    () => ({ ...store, logoUrl: brand.logoUrl || null, bannerUrl: banners.find((banner) => !isHeroBannerVideo(banner)) || brand.bannerUrl || null }),
    [store, brand.logoUrl, brand.bannerUrl, banners],
  );
  // The preview shows the banners before they are saved.
  const previewSections = useMemo(
    () => (heroBanners ? applyHeroBanners(preview.sections, heroBanners.hero, banners) : preview.sections),
    [heroBanners, preview.sections, banners],
  );

  const onSave = (then?: () => void) =>
    startSaving(async () => {
      const result = await saveDesignSystem(storeId, ds, version);
      if (result.success) {
        setVersion(result.data.version);
        setSavedDs(JSON.stringify(ds));
        toast.success(t("savedDraft"));
        then?.();
      } else {
        if (result.error === "versionConflict") setConflict(true);
        toast.error(t(`errors.${result.error}` as never));
      }
    });

  const onPublish = () =>
    startPublishing(async () => {
      const result = await publish(storeId);
      if (result.success) {
        toast.success(t("published", { number: result.data.revisionNumber }));
        setConfirmPublish(false);
        requestWelcomeGiftCheck();
      } else if (result.error === "topUpRequired") {
        // Offline for billing: the wallet page shows the message (docs/seller-top-up-rules.md §4).
        router.push(TOP_UP_TO_GO_ONLINE_HREF);
      } else if (result.error === "noActiveProduct") needsProduct();
      else toast.error(t(`errors.${result.error}` as never));
    });

  const onSaveBrand = () =>
    startSavingBrand(async () => {
      // "Design always wins" (owner, 2026-12-02): the banners are saved on the
      // store (live on the home hero at once, first one = the store's banner),
      // then copied into the home page draft so the website editor shows them too.
      if (heroBanners && bannersDirty) {
        const saved = await saveHeroBanners(storeId, banners);
        if (!saved.success) {
          toast.error(t(`errors.${saved.error}` as never));
          return;
        }
        setSavedBanners(JSON.stringify(banners));
        const sections = applyHeroBanners(heroBanners.content.sections, heroBanners.hero, banners);
        const draft = await saveDraft(storeId, heroBanners.pageId, { ...heroBanners.content, sections }, homeVersion);
        if (!draft.success) {
          // The banners are live; only the editor copy failed (the editor still shows them on open).
          if (draft.error === "versionConflict") setConflict(true);
          toast.error(t(`errors.${draft.error}` as never));
          return;
        }
        setHomeVersion(draft.data.draftVersion);
      }
      const result = await saveStoreGeneral(storeId, {
        logoUrl: brand.logoUrl || null,
        faviconUrl: brand.faviconUrl || null,
      });
      if (result.success) {
        setSavedBrand(JSON.stringify(brand));
        toast.success(t("brand.saved"));
        router.refresh();
      } else {
        toast.error(t(`errors.${result.error}` as never));
      }
    });

  const color = (key: ColorKey, value: string) => setDs((prev) => setToken(prev, "colors", key, value));
  const current = SECTIONS.find((section) => section.id === tab)!;

  return (
    <>
      <PageHeader
        className="sui-rise"
        title={t("title")}
        description={t("draftNote")}
        actions={
          <>
            <span
              className={cn(
                "inline-flex items-center gap-[7px] px-1.5 text-[12.5px] font-semibold max-[720px]:w-full",
                dirty ? "text-accent-ink" : "text-success",
              )}
            >
              <i aria-hidden className="size-2 rounded-full bg-current" />
              {dirty ? t("unsaved") : t("draftSaved")}
            </span>
            <SellerButton variant="outline" size="sm" disabled={disabled || !dirty} onClick={() => setDs(JSON.parse(savedDs))}>
              <RotateCcw aria-hidden />
              {t("discard")}
            </SellerButton>
            <SellerButton variant="outline" size="sm" disabled={disabled || !dirty || conflict} onClick={() => onSave()}>
              {saving ? <LoaderCircle className="animate-spin" aria-hidden /> : <Save aria-hidden />}
              {t("saveDraft")}
            </SellerButton>
            <SellerButton disabled={disabled || conflict} onClick={() => setConfirmPublish(true)}>
              {publishing ? <LoaderCircle className="animate-spin" aria-hidden /> : <UploadCloud aria-hidden />}
              {t("publish")}
            </SellerButton>
          </>
        }
      />
      {/* Publish puts every draft change on the live site (pages, template too), not only the design. */}
      <ConfirmActionDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title={t("publishConfirm.title")}
        description={t("publishConfirm.description")}
        confirmLabel={t("publish")}
        pending={saving || publishing}
        onConfirm={() => (dirty ? onSave(onPublish) : onPublish())}
      />
      {readOnly && <Note>{t("readOnly")}</Note>}
      {conflict && (
        <Note tone="danger">
          <span className="flex flex-wrap items-center justify-between gap-2">
            {t("errors.versionConflict")}
            <SellerButton variant="mini" size="xs" onClick={() => window.location.reload()}>
              <RotateCcw aria-hidden />
              {t("reload")}
            </SellerButton>
          </span>
        </Note>
      )}

      <div className={cn("grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] items-start gap-5 max-[1180px]:grid-cols-1", fontClassName)}>
        {/* The sections menu: a dropdown on phones (owner, 2026-12-13), a pill row that scrolls sideways up to 1180px, a vertical list beside the card from 1181px (like Store settings). */}
        <div className="sui-rise flex min-w-0 flex-col gap-3.5 [animation-delay:.05s] min-[1181px]:grid min-[1181px]:grid-cols-[176px_minmax(0,1fr)] min-[1181px]:items-start min-[1181px]:gap-4">
          <SectionSelect
            className="min-[721px]:hidden"
            label={t("jumpTo")}
            value={tab}
            onValueChange={(key) => setTab(key as SectionId)}
            groups={[{ options: SECTIONS.map(({ id, icon }) => ({ value: id, icon, label: t(`sections.${id}.title` as never) })) }]}
          />
          <PageTabs
            sticky={false}
            className="max-[720px]:hidden min-[1181px]:sticky min-[1181px]:top-6 min-[1181px]:flex-col min-[1181px]:gap-px min-[1181px]:overflow-visible min-[1181px]:rounded-[18px] min-[1181px]:p-2 min-[1181px]:[&>*]:h-auto min-[1181px]:[&>*]:min-h-[38px] min-[1181px]:[&>*]:flex-none min-[1181px]:[&>*]:justify-start min-[1181px]:[&>*]:whitespace-normal min-[1181px]:[&>*]:rounded-xl min-[1181px]:[&>*]:px-3 min-[1181px]:[&>*]:py-2 min-[1181px]:[&>*]:text-start"
            label={t("jumpTo")}
            value={tab}
            onChange={(key) => setTab(key as SectionId)}
            tabs={SECTIONS.map(({ id, icon }) => ({ key: id, icon, label: t(`sections.${id}.title` as never) }))}
          />

          <SellerCard
            key={tab}
            role="tabpanel"
            aria-labelledby={`design-${tab}-title`}
            className="sui-rise flex flex-col gap-5 px-6 pb-6 pt-[22px] max-[720px]:px-4 max-[720px]:pb-5 max-[720px]:pt-[18px]"
          >
            <div>
              <h2 id={`design-${tab}-title`} className="text-(length:--s-fs-head) font-bold text-(--s-ink)">
                {t(`sections.${current.id}.title` as never)}
              </h2>
              <p className="text-pretty text-[13px] text-(--s-subtle)">{t(`sections.${current.id}.description` as never)}</p>
            </div>

            {tab === "brand" && (
              <>
                <div className="rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface) p-3.5">
                  <LogoField value={brand.logoUrl} onChange={(logoUrl) => setBrand((b) => ({ ...b, logoUrl }))} name={store.name} disabled={readOnly || savingBrand} websiteStoreId={storeId} />
                </div>
                <FaviconField value={brand.faviconUrl} onChange={(faviconUrl) => setBrand((b) => ({ ...b, faviconUrl }))} disabled={readOnly || savingBrand} websiteStoreId={storeId} />
                {/* Only a theme whose hero has photos gets banners (owner, 2026-10-31). */}
                {heroBanners && (
                  <HeroBannerList kind={heroBanners.hero.kind} size={heroBanners.hero.size} max={heroBanners.hero.max} value={banners} onChange={setBanners} disabled={readOnly || savingBrand || conflict} storeId={storeId} />
                )}
                <Note>{t("brand.hint")}</Note>
                <div className="flex justify-end max-[720px]:[&>*]:flex-1">
                  <SellerButton variant="solid" disabled={readOnly || savingBrand || !brandDirty} onClick={onSaveBrand}>
                    {savingBrand ? <LoaderCircle className="animate-spin" aria-hidden /> : <Save aria-hidden />}
                    {t("brand.save")}
                  </SellerButton>
                </div>
              </>
            )}

            {tab === "colors" && (
              <>
                <div className="flex flex-col gap-2">
                  <p className={LABEL}>{t("colors.presets")}</p>
                  <div className="grid grid-cols-3 gap-2 max-[480px]:grid-cols-2" role="radiogroup" aria-label={t("colors.presets")}>
                    {PALETTE_PRESETS.map((p) => {
                      const swatch = { primary: "#145163", secondary: "#f2f5f4", accent: "#fdad28", ...p.colors };
                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="radio"
                          aria-checked={preset === p.id}
                          disabled={disabled}
                          onClick={() => setDs((prev) => ({ ...prev, colors: applyPreset(prev.colors, p.id) }))}
                          className={cn(CHOICE, "flex flex-col gap-2 p-2.5 text-start")}
                        >
                          <span className="flex h-[30px] overflow-hidden rounded-[9px]">
                            <span className="flex-[2]" style={{ background: swatch.primary }} />
                            <span className="flex-1" style={{ background: swatch.secondary }} />
                            <span className="flex-1" style={{ background: swatch.accent }} />
                          </span>
                          <b className="pe-5 text-[12.5px] font-bold text-(--s-text)">{t(`colors.preset.${p.id}` as never)}</b>
                          <ChoiceCheck selected={preset === p.id} className="end-2 top-auto bottom-2" />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex flex-col gap-3">
                  <div>
                    <p className={LABEL}>{t("colors.custom")}</p>
                    <p className="text-pretty text-xs text-(--s-faint)">{t("colors.customHint")}</p>
                  </div>
                  {COLOR_GROUPS.map((group) => (
                    <div key={group.id} className="flex flex-col gap-2">
                      <small className="text-xs font-bold text-(--s-faint)">{t(`colorGroups.${group.id}` as never)}</small>
                      <div className="grid grid-cols-2 gap-2 max-[600px]:grid-cols-1">
                        {COLOR_FIELDS.filter(({ key }) => group.keys.includes(key)).map(({ key, classic }) => {
                          const value = ds.colors[key] ?? "";
                          const shown = value && isHexColor(value) ? value : classic;
                          return (
                            <div key={key} className="flex items-center gap-2.5 rounded-(--s-r-field) border border-(--s-line) bg-(--s-surface) px-2.5 py-2 hover:border-(--s-outline)">
                              <label className="relative size-[34px] shrink-0 cursor-pointer overflow-hidden rounded-[10px] border border-black/10" style={{ background: value || classic }}>
                                <input
                                  type="color"
                                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                                  value={shown.length === 4 ? `#${[...shown.slice(1)].map((c) => c + c).join("")}` : shown}
                                  disabled={disabled}
                                  aria-label={t(`colors.fields.${key}` as never)}
                                  onChange={(e) => color(key, e.target.value)}
                                />
                              </label>
                              <div className="min-w-0 flex-1">
                                <b className="block truncate text-[13px] font-bold text-(--s-text)">{t(`colors.fields.${key}` as never)}</b>
                                <input
                                  dir="ltr"
                                  className={cn(
                                    "h-6 w-full bg-transparent text-start font-montserrat text-[11.5px] font-medium uppercase text-(--s-subtle) outline-none placeholder:text-(--s-faint) focus:text-(--s-text) rtl:text-end",
                                    value && !isHexColor(value) && "text-destructive",
                                  )}
                                  placeholder={classic}
                                  value={value}
                                  disabled={disabled}
                                  aria-label={`${t(`colors.fields.${key}` as never)} (hex)`}
                                  aria-invalid={Boolean(value && !isHexColor(value)) || undefined}
                                  onChange={(e) => color(key, e.target.value.trim())}
                                />
                              </div>
                              {value && (
                                <IconButton disabled={disabled} onClick={() => color(key, "")} aria-label={t("reset")} title={t("reset")} className="size-8 max-[600px]:size-10">
                                  <RotateCcw className="!size-3.5" aria-hidden />
                                </IconButton>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === "typography" && (
              <div className="flex flex-col gap-3">
                {/* Arabic sets headingFont/bodyFont (English uses them too unless set); English sets headingFontEn/bodyFontEn (owner, 2026-11-28). */}
                <Segmented
                  value={fontLocale}
                  onChange={(value) => {
                    setFontLocale(value);
                    setPreviewLocale(value);
                  }}
                  label={t("typography.language")}
                  className="self-start max-[600px]:self-stretch"
                  options={(["ar", "en"] as const).map((l) => ({ value: l, label: t(l === "ar" ? "typography.arabic" : "typography.english") }))}
                />
                <p className="text-pretty text-xs text-(--s-faint)">{t(fontLocale === "ar" ? "typography.hintAr" : "typography.hintEn")}</p>
                {fontLocale === "en" && !englishOn && <Note>{t("typography.englishOff")}</Note>}
                <div className="flex flex-col gap-2" role="radiogroup" aria-label={`${t("sections.typography.title")} · ${t(fontLocale === "ar" ? "typography.arabic" : "typography.english")}`}>
                  {fontLocale === "ar"
                    ? FONT_PAIRINGS.map((p) => (
                        <FontChoice
                          key={p.id}
                          heading={p.heading}
                          body={p.body}
                          selected={pairing.id === p.id}
                          disabled={disabled}
                          sampleHeading={t("typography.sampleHeading")}
                          sampleBody={t("typography.sampleBody")}
                          glyph="أب"
                          note={p.id === "classic" ? t("typography.classic") : undefined}
                          onSelect={() =>
                            setDs((prev) => ({
                              ...prev,
                              typography:
                                p.id === "classic"
                                  ? (({ headingFont: _h, bodyFont: _b, ...rest }) => rest)(prev.typography)
                                  : { ...prev.typography, headingFont: p.heading, bodyFont: p.body },
                            }))
                          }
                        />
                      ))
                    : EN_FONT_PAIRINGS.map((p) => {
                        const same = p.id === SAME_AS_ARABIC_PAIRING;
                        return (
                          <FontChoice
                            key={p.id}
                            heading={p.heading ?? pairing.heading}
                            body={p.body ?? pairing.body}
                            selected={enPairing?.id === p.id}
                            disabled={disabled}
                            sampleHeading={t("typography.sampleHeadingEn")}
                            sampleBody={t("typography.sampleBodyEn")}
                            sampleDir="ltr"
                            glyph="Aa"
                            title={same ? t("typography.sameAsArabic") : undefined}
                            onSelect={() =>
                              setDs((prev) => ({
                                ...prev,
                                typography:
                                  same || !p.heading || !p.body
                                    ? (({ headingFontEn: _h, bodyFontEn: _b, ...rest }) => rest)(prev.typography)
                                    : { ...prev.typography, headingFontEn: p.heading, bodyFontEn: p.body },
                              }))
                            }
                          />
                        );
                      })}
                </div>
              </div>
            )}

            {tab === "buttons" && (
              <div className="flex flex-col gap-2">
                <p className={LABEL}>{t("buttons.radius")}</p>
                <div className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-2" role="radiogroup" aria-label={t("buttons.radius")}>
                  {[undefined, ...RADIUS_OPTIONS].map((radius) => (
                    <button
                      key={radius ?? "classic"}
                      type="button"
                      role="radio"
                      aria-checked={ds.spacing.borderRadius === radius}
                      disabled={disabled}
                      onClick={() => setDs((prev) => setToken(prev, "spacing", "borderRadius", radius))}
                      className={cn(CHOICE, "flex flex-col items-center gap-2 px-2.5 py-3.5 text-[12.5px] font-semibold text-(--s-muted)")}
                    >
                      <span
                        className="inline-flex h-[30px] items-center px-4 text-xs font-semibold text-white"
                        style={{ background: ds.colors.primary ?? "#145163", borderRadius: radius ?? 12 }}
                      >
                        {t("buttons.sample")}
                      </span>
                      {radius === undefined ? t("buttons.classic") : `${radius}px`}
                      <ChoiceCheck selected={ds.spacing.borderRadius === radius} />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tab === "layout" && (
              <>
                <ChoiceRow
                  label={t("buttons.width")}
                  options={WIDTH_OPTIONS.map((o) => ({ id: o.id, value: o.value, label: t(`buttons.widths.${o.id}` as never) }))}
                  current={ds.spacing.containerMaxWidth}
                  disabled={disabled}
                  onSelect={(value) => setDs((prev) => setToken(prev, "spacing", "containerMaxWidth", value))}
                />
                <ChoiceRow
                  label={t("buttons.spacing")}
                  options={SPACING_OPTIONS.map((o) => ({ id: o.id, value: o.value, label: t(`buttons.spacings.${o.id}` as never) }))}
                  current={ds.spacing.sectionPaddingY}
                  disabled={disabled}
                  onSelect={(value) => setDs((prev) => setToken(prev, "spacing", "sectionPaddingY", value))}
                />
              </>
            )}

            {tab === "loading" && <LoadingScreenSettings storeId={storeId} initial={initial.loadingScreen} disabled={readOnly} />}
          </SellerCard>
          {tab === "loading" && <div className="min-w-0 min-[1181px]:col-start-2">{topLoader}</div>}
        </div>

        <aside className="sui-rise flex min-w-0 flex-col gap-2.5 [animation-delay:.1s] min-[1181px]:sticky min-[1181px]:top-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <b className="flex items-center gap-2 text-sm font-bold text-(--s-ink)">{t("preview.title")}</b>
            <div className="flex gap-1.5">
              <Segmented
                solid
                value={previewLocale}
                onChange={(value) => setPreviewLocale(value)}
                options={(["ar", "en"] as const).map((l) => ({ value: l, label: <span className="font-montserrat">{l.toUpperCase()}</span> }))}
              />
              <Segmented
                value={device}
                onChange={setDevice}
                options={[
                  { value: "desktop" as const, label: <DeviceIcon icon={Monitor} text={t("preview.desktop")} /> },
                  { value: "mobile" as const, label: <DeviceIcon icon={Smartphone} text={t("preview.mobile")} /> },
                ]}
              />
            </div>
          </div>
          <StoreSitePreview
            storeId={storeId}
            className="h-[calc(100dvh-160px)] min-h-[520px] rounded-(--s-r-card) border border-(--s-line) bg-linear-[160deg,var(--s-fill),var(--s-surface-2)] p-3 max-[1180px]:h-[70vh] max-[720px]:p-2"
            store={previewStore}
            catalog={catalog}
            sections={previewSections}
            header={preview.header}
            footer={preview.footer}
            theme={preview.theme}
            designSystem={ds}
            locale={previewLocale}
            defaultLocale={previewLocale}
            device={device}
            fontClassName={fontClassName}
            translated={translated}
          />
        </aside>
      </div>
    </>
  );
}

function DeviceIcon({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <span className="grid place-items-center">
      <Icon aria-hidden className="size-[15px]" />
      <span className="sr-only">{text}</span>
    </span>
  );
}

/** One font pairing card of Fonts › Arabic / English: the sample in the pair's fonts, then the font names. */
function FontChoice({
  heading,
  body,
  selected,
  disabled,
  sampleHeading,
  sampleBody,
  sampleDir,
  glyph,
  title,
  note,
  onSelect,
}: {
  heading: string;
  body: string;
  selected: boolean;
  disabled: boolean;
  sampleHeading: string;
  sampleBody: string;
  /** "ltr" for the English sample. */
  sampleDir?: "ltr";
  glyph: string;
  /** Shown above the sample (the "Same as Arabic" card). */
  title?: string;
  /** Added after the font names (the Classic pair). */
  note?: string;
  onSelect: () => void;
}) {
  const headingFamily = storeFontFamily(heading) ?? undefined;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(CHOICE, "flex items-center gap-3.5 px-3.5 py-3 text-start")}
    >
      <span
        aria-hidden
        className="grid size-12 shrink-0 place-items-center rounded-[13px] bg-primary-soft text-xl text-primary-ink"
        style={{ fontFamily: headingFamily }}
      >
        {glyph}
      </span>
      <span className="min-w-0 flex-1">
        {title && <b className="block text-[13px] font-bold text-(--s-text)">{title}</b>}
        <span dir={sampleDir} className="block text-start">
          <b className="block text-(length:--s-fs-head) font-bold leading-normal text-(--s-ink)" style={{ fontFamily: headingFamily }}>
            {sampleHeading}
          </b>
          <span className="block truncate text-[13px] text-(--s-muted)" style={{ fontFamily: storeFontFamily(body) ?? undefined }}>
            {sampleBody}
          </span>
        </span>
        <small dir="ltr" className="block text-start font-montserrat text-[11.5px] font-medium text-(--s-subtle) rtl:text-end">
          {heading === body ? heading : `${heading} · ${body}`}
          {note ? ` · ${note}` : ""}
        </small>
      </span>
      <Radio on={selected} />
    </button>
  );
}

/** The design's round radio (`.rd`). */
function Radio({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", on ? "border-(--s-primary) bg-(--s-primary) text-(--s-solid-fg)" : "border-(--s-field-strong)")}
    >
      {on && <Check className="size-3" strokeWidth={3} />}
    </span>
  );
}

function ChoiceRow<V extends number | undefined>({
  label,
  options,
  current,
  disabled,
  onSelect,
}: {
  label: string;
  options: { id: string; value: V; label: string }[];
  current: number | undefined;
  disabled: boolean;
  onSelect: (value: V) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className={LABEL}>{label}</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(112px,1fr))] gap-2" role="radiogroup" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={current === option.value}
            disabled={disabled}
            onClick={() => onSelect(option.value)}
            className={cn(CHOICE, "min-h-(--s-h-lg) px-3 py-2.5 text-[13px] font-semibold text-(--s-muted) aria-checked:text-(--s-ink)")}
          >
            {option.label}
            <ChoiceCheck selected={current === option.value} className="end-1 top-1 size-4" />
          </button>
        ))}
      </div>
    </div>
  );
}
