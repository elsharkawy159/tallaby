"use client";

import { ArrowDown, Check, FileSpreadsheet, ImagePlus, LayoutGrid, Link2, type LucideIcon, Loader2, Palette, Smartphone, Sparkles, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";
import { useRouter } from "@/i18n/navigation";
import { ChoiceCheck, Field, InputGroup, SellerButton, TextArea, TextInput } from "@/components/seller-ui";
import { readLogoColors } from "@/lib/brand/logo-colors.client";
import { cn } from "@/lib/utils";
import { post, postJson, shrinkImage } from "@/app/[locale]/(main)/ai-builder/builder.client";
import { BUILDER_LIMITS, type BuilderChatResponse } from "@/app/[locale]/(main)/ai-builder/builder.dto";
import { readSocialLinks } from "@/app/[locale]/(main)/ai-builder/builder.lib";
import { fetchProductImport } from "@/app/[locale]/(main)/stores/[storeId]/products/add/bulk-url-import.lib";
import { checkPickedFile, isPdfFile, readSheetFile } from "@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file-parse.client";
import { MAX_BULK_IMPORT_URLS } from "@/app/[locale]/(main)/stores/[storeId]/products/add/parse-product-import.types";
import { parseProductUrlList, shortProductUrl } from "@/app/[locale]/(main)/stores/[storeId]/products/add/product-url-list.lib";
import { BRAND_SWATCHES } from "@/app/[locale]/(builder)/ai-builder/_components/question-card.client";
import { attachFileBody, normalizeHex } from "@/app/[locale]/(builder)/ai-builder/_components/workspace.lib";
import { dataUrlFile, isInstagramLink, linkProductsSheet, parseDeliveryPrice, readEach, type BrandPageResponse, type LinkProduct } from "./ai-store-form.lib";
import { SETUP_STEPS_ID } from "./setup-checklist.lib";

/**
 * "Set up your store with AI" on a new seller's home (ROADMAP.md F-158b,
 * F-158g): two ways to start, with AI or by hand (the steps below). The AI one
 * opens a form in the same section: a full store or a landing page for one
 * product (F-158h), logo, page link, description, delivery
 * price, and products from product links or a file. An Instagram link fills the
 * logo and description from the page, through Meta's API (F-160a,
 * `readsPages`), and the logo gives the colour; the seller can change each. It
 * sends all of it once (`/api/ai/store-builder/begin`) and opens the AI Store
 * Builder, which asks only for what is missing.
 * Photos are shrunk here; files and product links are read from here too.
 */

type Photo = { file: File; url: string };
type ProductSource = "links" | "file";
type StoreType = "store" | "landing";

const IMAGE_TYPES = "image/jpeg,image/png,image/webp";
const SOURCES: readonly { key: ProductSource; icon: LucideIcon }[] = [
  { key: "links", icon: Link2 },
  { key: "file", icon: FileSpreadsheet },
];

const STORE_TYPES: readonly { key: StoreType; icon: LucideIcon }[] = [
  { key: "store", icon: LayoutGrid },
  { key: "landing", icon: Smartphone },
];

/** One card of a group where at most one is picked. */
const choiceClass =
  "relative flex min-h-12 cursor-pointer items-center gap-2 rounded-[14px] border-[1.5px] border-(--s-line) ps-3 pe-9 text-start text-[13.5px] font-semibold text-(--s-body) transition-colors hover:bg-(--s-hover) aria-pressed:border-(--s-primary) aria-pressed:text-(--s-ink) disabled:cursor-default disabled:opacity-50";

export function AiStoreComposer({ storeId, currency, replacesDesign, readsPages }: { storeId: string; currency: string; replacesDesign: boolean; readsPages: boolean }) {
  const t = useTranslations("home.aiStore");
  const tBuilder = useTranslations("aiBuilder");
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [storeType, setStoreType] = useState<StoreType>("store");
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [delivery, setDelivery] = useState("");
  const [source, setSource] = useState<ProductSource | null>(null);
  const [productLinks, setProductLinks] = useState("");
  const [logo, setLogo] = useState<Photo | null>(null);
  const [logoColors, setLogoColors] = useState<string[]>([]);
  const [page, setPage] = useState<{ link: string; name: string; captions: string[] } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [color, setColor] = useState<string | null>(null);
  /** The seller picked the colour (or none): a new logo doesn't change it. */
  const colorPicked = useRef(false);
  const [colorOpen, setColorOpen] = useState(false);
  const [hex, setHex] = useState("");
  const [busy, setBusy] = useState<"links" | "page" | "sending" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  /** Links read so far, null for one that couldn't be: a second try reads only new ones and goes on without those. */
  const readLinks = useRef(new Map<string, LinkProduct | null>());

  // One price for all Egypt: only for a store that sells in pounds.
  const asksDelivery = currency === "EGP";
  const disabled = busy !== null;
  // A landing page sells one product: one link, and no file.
  const landing = storeType === "landing";
  const maxLinks = landing ? 1 : MAX_BULK_IMPORT_URLS;

  // Preview links are freed when the box goes away.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const made = urls.current;
    return () => made.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  const photo = (picked: File): Photo => {
    const url = URL.createObjectURL(picked);
    urls.current.add(url);
    return { file: picked, url };
  };

  /** A new logo gives the brand colour, unless the seller picked one. */
  const takeLogo = async (picked: File | null) => {
    setLogo(picked && photo(picked));
    const found = picked ? (await readLogoColors(picked).catch(() => [])).slice(0, 3) : [];
    setLogoColors(found);
    if (!colorPicked.current) setColor(found[0] ?? null);
  };

  const pickLogo = (picked: File) => {
    const fits = IMAGE_TYPES.split(",").includes(picked.type);
    setError(fits ? null : tBuilder("errors.badFile"));
    if (fits) void takeLogo(picked);
  };

  /** The page's logo and words go where the seller gave none. A page that can't be read stops nothing. */
  const readPage = async (): Promise<{ filled: boolean; captions: string[] }> => {
    setBusy("page");
    setError(null);
    const answer = await postJson<BrandPageResponse>("/api/ai/store-builder/page", { link: link.trim() }).catch(() => null);
    setBusy(null);
    if (!answer?.ok) {
      setPage({ link: link.trim(), name: "", captions: [] });
      return { filled: false, captions: [] };
    }
    const { name, bio, captions, logo: picture } = answer.page;
    setPage({ link: link.trim(), name, captions });
    const fillsText = !text.trim() && Boolean(bio);
    if (fillsText) setText(`${name}: ${bio}`.slice(0, BUILDER_LIMITS.textMax));
    const fillsLogo = !logo && Boolean(picture);
    if (fillsLogo) await takeLogo(dataUrlFile(picture!, "logo"));
    return { filled: fillsText || fillsLogo, captions };
  };

  const pickFile = (picked: File) => {
    try {
      if (isPdfFile(picked)) throw new Error("pdf");
      checkPickedFile(picked);
      setFile(picked);
      setError(null);
    } catch {
      setError(t("badFile"));
    }
  };

  const chooseColor = (value: string | null) => {
    colorPicked.current = true;
    setColor(value);
    setColorOpen(false);
    setHex("");
  };

  /** The products of the pasted links; null when the seller has something to fix first (the error says what). */
  const productsFromLinks = async (): Promise<LinkProduct[] | null> => {
    const list = parseProductUrlList(productLinks, maxLinks);
    if (list.invalid[0]) {
      setError(t("productLinkBad", { link: list.invalid[0].slice(0, 60) }));
      return null;
    }
    if (!list.urls.length || list.overLimit) {
      setError(list.overLimit ? t("tooManyLinks", { max: maxLinks }) : t("productLinksEmpty"));
      return null;
    }
    const fresh = list.urls.filter((url) => !readLinks.current.has(url));
    if (fresh.length) {
      setBusy("links");
      (await readEach(fresh, fetchProductImport)).forEach((product, url) => readLinks.current.set(url, product));
    }
    const products = list.urls.flatMap((url) => readLinks.current.get(url) ?? []);
    if (!products.length) {
      // Nothing to go on with: the same links are tried again next time.
      list.urls.forEach((url) => readLinks.current.delete(url));
      setError(t("linksFailedAll"));
      return null;
    }
    const failed = fresh.filter((url) => !readLinks.current.get(url));
    if (failed.length) {
      setError(t("linksFailed", { count: failed.length, links: failed.slice(0, 3).map(shortProductUrl).join(" · ") }));
      return null;
    }
    return products;
  };

  /** The picked products as the builder reads them; null when there is something to fix first. */
  const readProducts = async (): Promise<ReturnType<typeof attachFileBody> | null> => {
    if (products === "file" && file) {
      const sheet = await readSheetFile(file, await file.arrayBuffer()).catch(() => null);
      if (!sheet) setError(t("badFile"));
      return sheet && attachFileBody(sheet.model);
    }
    const found = await productsFromLinks();
    return found && attachFileBody(linkProductsSheet(found, currency));
  };

  const pageUnread = readsPages && isInstagramLink(link) && page?.link !== link.trim();
  // A landing page has one way to give its product, so there is nothing to pick.
  const products = landing ? (productLinks.trim() ? "links" : null) : source;

  /** What the seller must fix before anything is read or sent. */
  const problem = (): string | null => {
    if (text.trim().length < 3 && !logo && !pageUnread) return t("needOne");
    if (link.trim() && !readSocialLinks(link).length) return t("linkBad");
    if (asksDelivery && parseDeliveryPrice(delivery) === undefined) return t("deliveryBad");
    if (products === "file" && !file) return t("fileEmpty");
    return null;
  };

  const submit = async () => {
    if (busy) return;
    const wrong = problem();
    setError(wrong);
    if (wrong) return;
    let captions = page?.link === link.trim() ? page.captions : [];
    if (pageUnread) {
      const read = await readPage();
      // What the page filled is the seller's to check first.
      if (read.filled) return;
      if (text.trim().length < 3 && !logo) return setError(t("needOne"));
      captions = read.captions;
    }
    setBusy("sending");
    try {
      // The products first: if they can't be read, nothing was sent yet.
      const rows = products ? await readProducts() : null;
      if (products && !rows) {
        setBusy(null);
        return;
      }
      setBusy("sending");
      const form = new FormData();
      const shippingPrice = asksDelivery ? (parseDeliveryPrice(delivery) ?? null) : null;
      form.set("fields", JSON.stringify({ storeId, storeType, text: text.trim(), links: link.trim(), pageText: captions.join("\n").slice(0, BUILDER_LIMITS.pageTextMax), color, logoColors, shippingPrice, fileFollows: Boolean(rows) }));
      if (logo) form.set("logo", await shrinkImage(logo.file), "logo.jpg");

      const begun = await post<BuilderChatResponse>("/api/ai/store-builder/begin", { method: "POST", body: form });
      if (!begun.ok) {
        setError(tBuilder.has(`errors.${begun.error}` as never) ? tBuilder(`errors.${begun.error}` as never) : tBuilder("errors.failed"));
        setBusy(null);
        return;
      }
      // If this fails, the builder says the products couldn't be read and asks again.
      if (rows) await postJson("/api/ai/store-builder/chat", products === "links" ? { ...rows, source: "links" } : rows);
      router.push("/ai-builder");
    } catch {
      setError(tBuilder("errors.badFile"));
      setBusy(null);
    }
  };

  const readNow = page !== null && page.link === link.trim();
  const pageNote = !readsPages ? (
    t("linkNote")
  ) : readNow && page.name ? (
    <span role="status" className="inline-flex items-start gap-1.5 font-semibold text-success">
      <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {t("pageRead", { name: page.name })}
    </span>
  ) : readNow ? (
    <span role="status">{t("pageUnread")}</span>
  ) : (
    t("linkReads")
  );

  return (
    <section aria-labelledby={`${id}-title`} className="sui-rise flex flex-col gap-4 rounded-[24px] border border-(--s-line) bg-(--s-surface) p-5 shadow-(--s-shadow-card) max-[600px]:p-4">
      <div>
        <h2 id={`${id}-title`} className="flex items-center gap-2 text-lg font-bold leading-[1.45] text-(--s-ink)">
          <Sparkles className="size-5 shrink-0 text-accent-ink" aria-hidden />
          {t("title")}
        </h2>
        <p className="text-pretty text-[13.5px] leading-[1.7] text-(--s-muted)">{t("description")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 max-[600px]:flex-col">
        <SellerButton
          type="button"
          variant={open ? "outline" : "amber"}
          aria-expanded={open}
          aria-controls={`${id}-form`}
          disabled={disabled}
          className="min-h-11 max-[600px]:w-full"
          onClick={() => setOpen((current) => !current)}
        >
          <Sparkles aria-hidden />
          {t("withAi")}
        </SellerButton>
        <span className="text-[13.5px] font-semibold text-(--s-muted)">{t("or")}</span>
        <SellerButton asChild variant="outline" className="min-h-11 max-[600px]:w-full">
          <a href={`#${SETUP_STEPS_ID}`} onClick={() => !disabled && setOpen(false)}>
            <ArrowDown aria-hidden />
            {t("byHand")}
          </a>
        </SellerButton>
      </div>

      <form
        id={`${id}-form`}
        hidden={!open}
        aria-busy={disabled}
        noValidate
        className={cn("flex-col gap-5 border-t border-(--s-line) pt-4", open && "flex")}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset className="min-w-0">
          <legend className="mb-2 text-[13.5px] font-bold text-(--s-text)">{t("storeType")}</legend>
          <div className="grid grid-cols-2 gap-2 max-[600px]:grid-cols-1">
            {STORE_TYPES.map(({ key, icon: Icon }) => (
              <button
                key={key}
                type="button"
                disabled={disabled}
                aria-pressed={storeType === key}
                onClick={() => {
                  setStoreType(key);
                  setError(null);
                }}
                className={cn(choiceClass, "py-3")}
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                <span className="flex min-w-0 flex-col">
                  <span className="text-[14px] font-bold">{t(`storeTypes.${key}.title`)}</span>
                  <span className="text-[12.5px] font-normal text-(--s-muted)">{t(`storeTypes.${key}.note`)}</span>
                </span>
                <ChoiceCheck selected={storeType === key} middle />
              </button>
            ))}
          </div>
        </fieldset>

        <Field label={t("label")} htmlFor={`${id}-text`}>
          <TextArea
            id={`${id}-text`}
            rows={2}
            value={text}
            maxLength={BUILDER_LIMITS.textMax}
            disabled={disabled}
            placeholder={landing ? t("placeholderOne") : t("placeholder")}
            className="min-h-20"
            onChange={(event) => setText(event.target.value)}
          />
        </Field>

        <div className="grid grid-cols-2 gap-x-4 gap-y-5 max-[720px]:grid-cols-1">
          <Field label={t("logo")} hint={t("optional")} note={t("logoNote")}>
            <div className="flex flex-wrap items-center gap-1.5">
              {logo ? (
                <ul>
                  <PhotoChip src={logo.url} name={t("logo")} label={t("remove", { name: t("logo") })} disabled={disabled} onRemove={() => void takeLogo(null)} />
                </ul>
              ) : (
                <Tool icon={<ImagePlus aria-hidden />} disabled={disabled} onClick={() => logoInput.current?.click()}>
                  {t("logoAdd")}
                </Tool>
              )}
              <Popover open={colorOpen} onOpenChange={setColorOpen}>
                <PopoverTrigger asChild>
                  <button type="button" disabled={disabled} className={toolClass}>
                    {color ? <span className="size-4 rounded-full ring-1 ring-black/15" style={{ backgroundColor: color }} aria-hidden /> : <Palette aria-hidden />}
                    {t("color")}
                  </button>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-64 p-3">
                  <p className="mb-2 text-[13px] font-bold text-(--s-ink)">{t("colorPick")}</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[...new Set([...logoColors, ...BRAND_SWATCHES])].map((swatch) => (
                      <button key={swatch} type="button" aria-label={swatch} aria-pressed={color === swatch} onClick={() => chooseColor(swatch)} className="grid size-11 cursor-pointer place-items-center rounded-full aria-pressed:ring-2 aria-pressed:ring-(--s-focus)">
                        <span className="size-8 rounded-full ring-1 ring-black/10" style={{ backgroundColor: swatch }} />
                      </button>
                    ))}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      dir="ltr"
                      value={hex}
                      maxLength={7}
                      placeholder="#1e5bb8"
                      aria-label={tBuilder("ws.composer.hex")}
                      className="h-11 min-w-0 flex-1 rounded-xl border border-(--s-field) bg-(--s-surface) px-3 font-montserrat text-[13px] text-(--s-ink) outline-none focus:border-(--tallaby-teal-300)"
                      onChange={(event) => setHex(event.target.value)}
                      onKeyDown={(event) => {
                        const value = normalizeHex(hex);
                        if (event.key !== "Enter") return;
                        // Never the form's own submit.
                        event.preventDefault();
                        if (value) chooseColor(value);
                      }}
                    />
                    <SellerButton type="button" size="sm" className="min-h-11" disabled={!normalizeHex(hex)} onClick={() => chooseColor(normalizeHex(hex))}>
                      {tBuilder("ws.composer.useColor")}
                    </SellerButton>
                  </div>
                  {color && (
                    <button type="button" onClick={() => chooseColor(null)} className="mt-1 min-h-11 cursor-pointer text-[13px] font-semibold text-(--s-link)">
                      {t("noColor")}
                    </button>
                  )}
                </PopoverContent>
              </Popover>
            </div>
          </Field>

          <Field label={t("link")} hint={t("optional")} htmlFor={`${id}-link`} note={pageNote}>
            <TextInput
              id={`${id}-link`}
              dir="ltr"
              type="text"
              inputMode="url"
              value={link}
              maxLength={500}
              disabled={disabled}
              placeholder={t("linkPlaceholder")}
              onChange={(event) => setLink(event.target.value)}
            />
            {pageUnread && (
              <SellerButton type="button" variant="outline" size="sm" className="min-h-11 self-start" disabled={disabled} onClick={() => void readPage()}>
                {busy === "page" ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
                {busy === "page" ? t("readingPage") : t("readPage")}
              </SellerButton>
            )}
          </Field>

          {asksDelivery && (
            <Field label={t("delivery")} hint={t("optional")} htmlFor={`${id}-delivery`} note={t("deliveryNote")}>
              <InputGroup
                id={`${id}-delivery`}
                inputMode="decimal"
                value={delivery}
                maxLength={8}
                disabled={disabled}
                placeholder="60"
                end={t("pounds")}
                onChange={(event) => setDelivery(event.target.value)}
              />
            </Field>
          )}
        </div>

        <fieldset className="flex min-w-0 flex-col gap-2.5">
          <legend className="mb-2 text-[13.5px] font-bold text-(--s-text)">{landing ? t("productLink") : t("products")}</legend>
          {!landing && <div className="grid grid-cols-2 gap-2 max-[600px]:grid-cols-1">
            {SOURCES.map(({ key, icon: Icon }) => (
              <button
                key={key}
                type="button"
                disabled={disabled}
                aria-pressed={source === key}
                onClick={() => {
                  setSource((current) => (current === key ? null : key));
                  setError(null);
                }}
                className={choiceClass}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {t(`sources.${key}`)}
                <ChoiceCheck selected={source === key} middle />
              </button>
            ))}
          </div>}

          {(landing || source === "links") && (
            <Field
              label={landing ? undefined : t("productLinks")}
              htmlFor={`${id}-product-links`}
              note={landing ? t("productLinkNote") : t("productLinksNote", { max: MAX_BULK_IMPORT_URLS })}
            >
              <TextArea
                id={`${id}-product-links`}
                aria-label={landing ? t("productLink") : undefined}
                dir="ltr"
                rows={landing ? 1 : 3}
                value={productLinks}
                maxLength={20_000}
                disabled={disabled}
                placeholder="https://"
                onChange={(event) => setProductLinks(event.target.value)}
              />
            </Field>
          )}
          {!landing && source === "file" &&
            (file ? (
              <ul className="flex">
                <Chip label={t("remove", { name: file.name })} disabled={disabled} onRemove={() => setFile(null)}>
                  <FileSpreadsheet className="size-4 shrink-0" aria-hidden />
                  <span className="max-w-40 truncate" dir="ltr">
                    {file.name}
                  </span>
                </Chip>
              </ul>
            ) : (
              <div>
                <Tool icon={<FileSpreadsheet aria-hidden />} disabled={disabled} onClick={() => fileInput.current?.click()}>
                  {t("file")}
                </Tool>
              </div>
            ))}
        </fieldset>

        {error && (
          <p role="alert" className="text-[13px] font-semibold [overflow-wrap:anywhere] text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <SellerButton type="submit" variant="amber" disabled={disabled} className="min-h-11 max-[600px]:w-full">
            {disabled ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {busy === "links" ? t("readingLinks") : busy === "page" ? t("readingPage") : busy ? t("reading") : t("submit")}
          </SellerButton>
          <p className="min-w-0 text-pretty text-[12.5px] text-(--s-subtle)">{replacesDesign ? t("keeps") : t("review")}</p>
        </div>

        <PhotoInput inputRef={logoInput} onPick={pickLogo} />
        <input
          ref={fileInput}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = "";
            if (picked) pickFile(picked);
          }}
        />
      </form>
    </section>
  );
}

const toolClass =
  "inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full border border-(--s-line) px-3 text-[13px] font-semibold text-(--s-body) transition-colors hover:bg-(--s-hover) aria-pressed:bg-(--s-fill) disabled:cursor-default disabled:opacity-40 [&_svg]:size-4";

function Tool({ icon, pressed, disabled, onClick, children }: { icon: ReactNode; pressed?: boolean; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" disabled={disabled} {...(pressed !== undefined && { "aria-pressed": pressed })} onClick={onClick} className={toolClass}>
      {icon}
      {children}
    </button>
  );
}

function Chip({ label, disabled, onRemove, children, className }: { label: string; disabled: boolean; onRemove: () => void; children: ReactNode; className?: string }) {
  return (
    <li className={cn("flex min-h-11 items-center gap-2 rounded-xl border border-(--s-line) bg-(--s-tint) ps-2.5 text-[13px] text-(--s-body)", className)}>
      {children}
      <button type="button" aria-label={label} disabled={disabled} onClick={onRemove} className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-(--s-subtle) hover:text-(--s-ink) disabled:cursor-default disabled:opacity-40">
        <X className="size-4" aria-hidden />
      </button>
    </li>
  );
}

function PhotoChip({ src, name, ...rest }: { src: string; name: string; label: string; disabled: boolean; onRemove: () => void }) {
  return (
    <Chip {...rest} className="ps-1 max-[600px]:gap-0">
      {/* A local preview (blob:), which next/image can't load. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" className="size-9 rounded-lg object-cover" />
      <span className="max-[600px]:sr-only">{name}</span>
    </Chip>
  );
}

function PhotoInput({ inputRef, onPick }: { inputRef: React.RefObject<HTMLInputElement | null>; onPick: (file: File) => void }) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept={IMAGE_TYPES}
      className="hidden"
      onChange={(event) => {
        const picked = event.target.files?.[0];
        event.target.value = "";
        if (picked) onPick(picked);
      }}
    />
  );
}
