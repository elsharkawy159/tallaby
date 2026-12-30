"use client";

import { isTemplatePage } from "@workspace/store-sections";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { CodeXml, LayoutTemplate, LoaderCircle, Monitor, MousePointer2, RotateCcw, Smartphone } from "lucide-react";
import type { DesignSystem, SectionInstance, SiteLocale } from "@workspace/store-sections";
import {
  CHROME_DESIGN_PROP,
  CHROME_OPTIONS,
  DEFAULT_FOOTER_DESIGN,
  DEFAULT_HEADER_DESIGN,
  LOGO_HEIGHT_MOBILE_PROP,
  LOGO_HEIGHT_PROP,
  isCodePart,
  readFooterDesign,
  readHeaderDesign,
  setFooterDesign,
  setHeaderDesign,
  type ChromePart,
  type FooterDesign,
  type HeaderDesign,
  type NavPage,
  type StoreProfile,
} from "@workspace/store-sections/render";
import { chromeFromFile, hasOwnDesign, namesChromeFile, withOwnDesign, type ChromeFiles } from "@workspace/store-sections/config";
import { sectionFileId } from "@workspace/lib/store-sites/site-files";
import { Scaled } from "@workspace/store-editor/ide/ide-preview.client";
import type { EditorBrand, EditorCategory, EditorErrorKey } from "@workspace/store-editor/editor.dto";
import { Link, useRouter } from "@/i18n/navigation";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { Modal, Note, SaveBar, Segmented, SellerButton, SellerCard } from "@/components/seller-ui";
import { LogoField } from "@/components/stores/brand-image-fields.client";
import { cn } from "@/lib/utils";
import { blocksEditorHref, codeFileHref, manualEditorHref, UI_BLOCKS_AVAILABLE } from "@/app/[locale]/(builder)/stores/[storeId]/editor/editor-entry.lib";
import { restorePart } from "@/app/[locale]/(builder)/stores/[storeId]/editor/code/server/code-editor.server";
import { saveChrome } from "@/app/[locale]/(builder)/stores/[storeId]/editor/server/editor.server";
import { saveStoreGeneral } from "../../../settings/store-settings.server";
import { StoreSitePreview, type PreviewDevice } from "../../_components/site-preview.client";
import type { WebsitePageRow } from "../../website.types";
import { ChromeDataProvider, type ChromeData } from "./chrome-fields.client";
import { linkTargets, textLocales } from "./chrome.lib";
import { FooterSettings } from "./footer-settings.client";
import { HeaderSettings, type Change } from "./header-settings.client";

const DesignPicker = dynamic(() => import("./design-picker.client"), {
  ssr: false,
  loading: () => <LoaderCircle aria-hidden className="mx-auto my-16 size-5 animate-spin text-(--s-subtle)" />,
});

export type ChromeInitial = {
  header: SectionInstance | null;
  footer: SectionInstance | null;
  /** `stores.chrome_version`: both parts are saved against it. */
  version: number;
  /** The theme's header and footer files, which draw both parts unless the seller chose a design of their own. */
  theme: ChromeFiles | null;
  designSystem: DesignSystem;
  /** The top of the home page, under the header in its preview. */
  top: SectionInstance[];
  categories: EditorCategory[];
  brands: EditorBrand[];
  /** The store's languages. */
  locales: SiteLocale[];
  defaultLocale: SiteLocale;
  /** UI Blocks and the Code Editor are on. */
  codeEditor: boolean;
  /** Which parts are the seller's own code; a Liquid theme's own header and footer are code too, but not theirs. */
  ownCode: Record<ChromePart, boolean>;
  store: StoreProfile;
  fontClassName: string;
};

type Draft = { header: SectionInstance | null; footer: SectionInstance | null; headerDesign: HeaderDesign; footerDesign: FooterDesign };

const draftOf = ({ header, footer }: Pick<ChromeInitial, "header" | "footer">): Draft => ({ header, footer, headerDesign: readHeaderDesign(header), footerDesign: readFooterDesign(footer) });
/** The parts as they are drawn and saved. */
const drawnParts = (draft: Draft) => ({
  header: draft.header && setHeaderDesign(draft.header, draft.headerDesign),
  footer: draft.footer && setFooterDesign(draft.footer, draft.footerDesign),
});
/** Links and columns the seller started but didn't finish: cleaning would drop them without a word. */
function unfinished(draft: Draft): boolean {
  const parts = drawnParts(draft);
  const links = (entries: readonly { links?: readonly unknown[] }[]) => entries.reduce((sum, entry) => sum + 1 + (entry.links?.length ?? 0), 0);
  return links(readHeaderDesign(parts.header).menu.items as { links?: unknown[] }[]) < links(draft.headerDesign.menu.items as { links?: unknown[] }[]) || links(readFooterDesign(parts.footer).columns.items) < links(draft.footerDesign.columns.items);
}

/** The part without any of the seller's settings: as the theme made it. */
function asTheme(part: SectionInstance): SectionInstance {
  const drop = new Set<string>([...CHROME_OPTIONS, CHROME_DESIGN_PROP, LOGO_HEIGHT_PROP, LOGO_HEIGHT_MOBILE_PROP]);
  return { ...part, props: Object.fromEntries(Object.entries(part.props).filter(([key]) => !drop.has(key))) };
}

/**
 * Website › Header & footer (ROADMAP.md F-134): every setting of one part
 * beside its live preview. Both parts are drafts until Publish. A part that is
 * the seller's own code is drawn too, with the settings that work around it and
 * the way to its file.
 */
export function ChromeWorkspace({ storeId, part, initial, pages, readOnly }: { storeId: string; part: ChromePart; initial: ChromeInitial; pages: WebsitePageRow[]; readOnly: boolean }) {
  const t = useTranslations("headerFooter");
  const te = useTranslations("storeEditor");
  const router = useRouter();
  const [draft, setDraft] = useState(() => draftOf(initial));
  const [saved, setSaved] = useState(() => drawnParts(draftOf(initial)));
  const [version, setVersion] = useState(initial.version);
  const [logoUrl, setLogoUrl] = useState(initial.store.logoUrl ?? "");
  const [conflict, setConflict] = useState(false);
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [locale, setLocale] = useState(initial.defaultLocale);
  const [dialog, setDialog] = useState<"designs" | "reset" | "restore" | null>(null);
  const [saving, startSaving] = useTransition();

  const parts = useMemo(() => drawnParts(draft), [draft]);
  // Typing half a link is unsaved work too, though nothing drawn changed yet.
  const incomplete = unfinished(draft);
  const changed = (key: ChromePart) => JSON.stringify(parts[key]) !== JSON.stringify(saved[key]);
  const dirty = changed("header") || changed("footer") || incomplete;
  const current = draft[part];
  const code = isCodePart(current);
  const ownCode = code && initial.ownCode[part];
  const translated = initial.locales.length > 1;
  const hasLogo = Boolean(logoUrl);
  const errorText = (error: string) => te(`errors.${error as EditorErrorKey}` as "errors.generic");

  const save = (then?: () => void) => {
    if (incomplete) return void toast.error(t("unfinished"));
    startSaving(async () => {
      let at = version;
      for (const key of ["header", "footer"] as const) {
        if (!changed(key)) continue;
        const result = await saveChrome(storeId, key, parts[key], at).catch(() => null);
        if (!result?.success) {
          if (result?.error === "versionConflict") setConflict(true);
          return void toast.error(errorText(result?.error ?? "generic"));
        }
        at = result.data.version;
        setVersion(at);
        setSaved((now) => ({ ...now, [key]: parts[key] }));
      }
      toast.success(t("saved"));
      then?.();
    });
  };

  const restore = () =>
    startSaving(async () => {
      const result = await restorePart(storeId, { part, version }).catch(() => null);
      if (result?.success) return window.location.reload();
      setDialog(null);
      toast.error(result?.error === "noOriginal" ? t("code.noOriginal") : errorText(result?.error ?? "generic"));
    });

  const changeLogo = async (next: string) => {
    const before = logoUrl;
    setLogoUrl(next);
    const result = await saveStoreGeneral(storeId, { logoUrl: next || null }).catch(() => null);
    if (result?.success) toast.success(t("logo.saved"));
    else {
      setLogoUrl(before);
      toast.error(errorText("generic"));
    }
  };

  const changePart =
    (key: ChromePart): Change =>
    (update) =>
      setDraft((now) => (now[key] ? { ...now, [key]: update(now[key]) } : now));

  const disabled = readOnly || conflict || saving;
  const data = useMemo<ChromeData>(
    () => ({
      storeId,
      disabled: readOnly || conflict,
      locales: textLocales(initial.locales, initial.defaultLocale),
      targets: linkTargets(pages, initial.categories, initial.brands),
      categories: initial.categories,
      brands: initial.brands,
    }),
    [storeId, readOnly, conflict, initial, pages],
  );
  const store = useMemo<StoreProfile>(() => ({ ...initial.store, logoUrl: logoUrl || null }), [initial.store, logoUrl]);
  const catalog = useMemo(() => ({ products: [], categories: initial.categories, brands: initial.brands }), [initial.categories, initial.brands]);
  const navPages = useMemo<NavPage[]>(
    () => pages.filter((page) => !isTemplatePage(page) && (page.isHome || page.showInNav)).map((page) => ({ name: page.name[locale] || page.name.ar || page.name.en || page.slug, href: page.isHome ? "/" : `/${page.slug}`, isHome: page.isHome })),
    [pages, locale],
  );

  /** The editors read the saved draft, so unsaved work is saved first. */
  const openEditor = (href: string) => (dirty && !readOnly ? save(() => router.push(href)) : router.push(href));
  const fromTheme = namesChromeFile(part, current) || chromeFromFile(part, current, initial.theme) !== null;
  const replacedTheme = current !== null && hasOwnDesign(current) && chromeFromFile(part, withOwnDesign(current, false), initial.theme) !== null;
  const codeHref = fromTheme ? codeFileHref(storeId, sectionFileId(part)) : codeFileHref(storeId, part, { convert: !code });
  const logoUpload = <LogoField value={logoUrl} onChange={(next) => void changeLogo(next)} name={store.name} disabled={disabled} websiteStoreId={storeId} />;

  return (
    <ChromeDataProvider value={data}>
      {readOnly && <Note>{t("readOnly")}</Note>}
      {conflict && (
        <Note tone="danger">
          <span className="flex flex-wrap items-center justify-between gap-2">
            {errorText("versionConflict")}
            <SellerButton variant="mini" size="xs" onClick={() => window.location.reload()}>
              <RotateCcw aria-hidden />
              {t("reload")}
            </SellerButton>
          </span>
        </Note>
      )}

      <div className={cn("grid grid-cols-[minmax(340px,420px)_minmax(0,1fr)] items-start gap-5 max-[1080px]:grid-cols-1", initial.fontClassName)}>
        <div className="sui-rise flex min-w-0 flex-col gap-3.5 max-[1080px]:order-2">
          <SellerCard className="flex flex-col gap-3 p-4">
            <div>
              <h2 className="text-(length:--s-fs-sub) font-bold text-(--s-ink)">{t(ownCode ? `code.${part}` : `start.${part}`)}</h2>
              <p className="text-pretty text-xs text-(--s-subtle)">{t(ownCode ? "code.body" : "start.body")}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <SellerButton variant={ownCode ? "outline" : "solid"} size="sm" disabled={disabled} onClick={() => setDialog("designs")}>
                <LayoutTemplate aria-hidden />
                {t("designs.open")}
              </SellerButton>
              {code && (
                <>
                  {/* UI Blocks is hidden for now (owner, 2026-12-15, F-146g). */}
                  {UI_BLOCKS_AVAILABLE && (
                    <SellerButton variant="outline" size="sm" onClick={() => openEditor(blocksEditorHref(storeId))}>
                      <MousePointer2 aria-hidden />
                      {t("code.fields")}
                    </SellerButton>
                  )}
                  {ownCode && (
                    <SellerButton variant="outline" size="sm" disabled={disabled} onClick={() => setDialog("restore")}>
                      <RotateCcw aria-hidden />
                      {t("code.restore")}
                    </SellerButton>
                  )}
                </>
              )}
              {replacedTheme && (
                <SellerButton variant="outline" size="sm" disabled={disabled} onClick={() => changePart(part)((now) => withOwnDesign(now, false))}>
                  <RotateCcw aria-hidden />
                  {t("start.useTheme")}
                </SellerButton>
              )}
              {!code && current && JSON.stringify(asTheme(current).props) !== JSON.stringify(parts[part]?.props) && (
                <SellerButton variant="outline" size="sm" disabled={disabled} onClick={() => setDialog("reset")}>
                  <RotateCcw aria-hidden />
                  {t("reset.open")}
                </SellerButton>
              )}
            </div>
          </SellerCard>

          {current ? (
            <SellerCard className="overflow-hidden p-0">
              {part === "header" ? (
                <HeaderSettings
                  key="header"
                  header={current}
                  onHeader={changePart("header")}
                  design={draft.headerDesign}
                  onDesign={(patch) => setDraft((now) => ({ ...now, headerDesign: { ...now.headerDesign, ...patch } }))}
                  pages={pages}
                  hasLogo={hasLogo}
                  translated={translated}
                  logoUpload={logoUpload}
                  code={code}
                />
              ) : (
                <FooterSettings
                  key="footer"
                  footer={current}
                  onFooter={changePart("footer")}
                  design={draft.footerDesign}
                  onDesign={(patch) => setDraft((now) => ({ ...now, footerDesign: { ...now.footerDesign, ...patch } }))}
                  hasLogo={hasLogo}
                  translated={translated}
                  defaultLocale={initial.defaultLocale}
                  socialCount={store.social?.length ?? 0}
                  logoUpload={logoUpload}
                  code={code}
                />
              )}
            </SellerCard>
          ) : (
            <Note>{t(`none.${part}`)}</Note>
          )}
        </div>

        <aside className="sui-rise flex min-w-0 flex-col gap-2.5 [animation-delay:.05s] max-[1080px]:order-1 min-[1081px]:sticky min-[1081px]:top-[140px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <Segmented
                label={t("preview.device")}
                value={device}
                onChange={setDevice}
                options={[
                  { value: "desktop" as const, label: <DeviceLabel icon={Monitor} text={t("devices.desktop")} /> },
                  { value: "mobile" as const, label: <DeviceLabel icon={Smartphone} text={t("devices.mobile")} /> },
                ]}
              />
              {translated && (
                <Segmented label={t("preview.language")} value={locale} onChange={setLocale} options={initial.locales.map((value) => ({ value, label: <span className="font-montserrat">{value.toUpperCase()}</span> }))} />
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {initial.codeEditor && current && (
                <SellerButton variant="mini" size="xs" disabled={saving} onClick={() => openEditor(codeHref)}>
                  <CodeXml aria-hidden />
                  {t("editCode")}
                </SellerButton>
              )}
              <SellerButton variant="mini" size="xs" disabled={saving} onClick={() => openEditor(manualEditorHref(storeId))}>
                <MousePointer2 aria-hidden />
                {t("editDragDrop")}
              </SellerButton>
            </div>
          </div>
          <div className="h-[calc(100dvh-230px)] min-h-[440px] rounded-(--s-r-card) border border-(--s-line) bg-linear-[160deg,var(--s-fill),var(--s-surface-2)] p-3 max-[1080px]:h-[52vh] max-[1080px]:min-h-[320px] max-[720px]:p-2">
            <Scaled device={device}>
              <StoreSitePreview
                key={part}
                storeId={storeId}
                className="h-full"
                store={store}
                catalog={catalog}
                sections={part === "header" ? initial.top : NO_SECTIONS}
                header={part === "header" ? parts.header : null}
                footer={part === "footer" ? parts.footer : null}
                theme={initial.theme}
                designSystem={initial.designSystem}
                locale={locale}
                defaultLocale={initial.defaultLocale}
                device={device}
                fontClassName={initial.fontClassName}
                translated={translated}
                pages={navPages}
                bottomNav={part === "header"}
                layout={false}
              />
            </Scaled>
          </div>
          <p className="text-pretty text-center text-xs text-(--s-faint)">
            {t("preview.note")}{" "}
            <Link href={`/stores/${storeId}/website`} className="font-semibold text-(--s-link)">
              {t("preview.publish")}
            </Link>
          </p>
        </aside>
      </div>

      <Modal open={dialog === "designs"} onOpenChange={(open) => !open && setDialog(null)} title={t(`designs.${part}`)} description={t(code ? "designs.replacesCode" : "designs.body")} width={920} className="max-h-[90dvh] overflow-y-auto">
        {dialog === "designs" && (
          <DesignPicker
            part={part}
            current={parts[part]}
            look={{ store, catalog, designSystem: initial.designSystem, locale, fontClassName: initial.fontClassName, translated }}
            storeName={store.name}
            defaultLocale={initial.defaultLocale}
            onPick={(instance) => {
              setDraft((now) => ({ ...now, [part]: instance }));
              setDialog(null);
            }}
          />
        )}
      </Modal>
      <ConfirmActionDialog
        open={dialog === "reset"}
        onOpenChange={(open) => !open && setDialog(null)}
        title={t(`reset.${part}`)}
        description={t("reset.body")}
        confirmLabel={t("reset.open")}
        onConfirm={() => {
          setDraft((now) => ({ ...now, [part]: now[part] && asTheme(now[part]), ...(part === "header" ? { headerDesign: DEFAULT_HEADER_DESIGN } : { footerDesign: DEFAULT_FOOTER_DESIGN }) }));
          setDialog(null);
        }}
      />
      <ConfirmActionDialog open={dialog === "restore"} onOpenChange={(open) => !open && setDialog(null)} title={t("code.restoreTitle")} description={t("code.restoreBody")} confirmLabel={t("code.restore")} pending={saving} onConfirm={restore} />
      <SaveBar dirty={dirty && !readOnly} saving={saving} saveDisabled={conflict} onSave={() => save()} onDiscard={() => setDraft(draftOf(saved))} message={t("unsaved")} saveLabel={t("save")} />
    </ChromeDataProvider>
  );
}

const NO_SECTIONS: SectionInstance[] = [];

function DeviceLabel({ icon: Icon, text }: { icon: typeof Monitor; text: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <Icon aria-hidden className="size-[15px]" />
      <span className="max-[480px]:sr-only">{text}</span>
    </span>
  );
}
