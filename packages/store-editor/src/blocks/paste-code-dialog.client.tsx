"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronDown, CircleAlert, Copy, FileUp, Loader2, Monitor, Plus, Smartphone, TriangleAlert } from "lucide-react";
import { IMPORT_MAX_BYTES } from "@workspace/store-sections/code-import-types";
import type { SiteLocale } from "@workspace/store-sections";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { SegmentedControl, SegmentedControlItem } from "@workspace/ui/components/segmented-control";
import { Switch } from "@workspace/ui/components/switch";
import { cn } from "@workspace/ui/lib/utils";
import type { CodeImportInput, CodeImportSection, CodeImportView, EditorAdapter } from "../adapter.types";
import { codeIssueLine, type CodeIssueTranslator } from "../code/code-issues.lib";
import type { EditorErrorKey, EditorProduct } from "../editor.dto";
import { ImportPreview, type PasteSite, type PreviewWidth } from "./import-preview.client";
import {
  PASTE_FILE_TYPES,
  canAddPart,
  defaultTicks,
  fillPrompt,
  groupNotes,
  isPasteFile,
  isPasteTooLarge,
  keepTicks,
  partsBytes,
  productChoices,
  type ConvertedPage,
  type NoteLine,
  type PasteLimits,
} from "./paste-code.lib";

export type { PasteLimits } from "./paste-code.lib";
export type { PasteSite } from "./import-preview.client";

/** `insert`: added to a page. `replace`: takes the place of one section. `page`: a new page, with a name. */
export type PasteMode = "insert" | "replace" | "page";
/** `message`: why it wasn't added, in the seller's language; the dialog stays open and shows it. */
export type PasteAddResult = { ok: true } | { ok: false; message: string };

export type PasteCodeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: PasteMode;
  /** The host's converter (`adapter.code.importHtml`). */
  importHtml: NonNullable<NonNullable<EditorAdapter["code"]>["importHtml"]>;
  /** The site language being edited: the previews are drawn in it. */
  locale: SiteLocale;
  /** This store's products, newest first. */
  catalog: { products: readonly EditorProduct[] };
  /** The store's look, for the preview, and its name, for the prompt. */
  site: PasteSite;
  /** Adds the chosen parts (each \`code\` element with its \`nodeId\` and \`props\`). `page` only in `page` mode. */
  onAdd: (sections: CodeImportSection[], page?: { name: string }) => PasteAddResult | Promise<PasteAddResult>;
  /** Room left where the parts go; unset = not checked here. */
  limits?: PasteLimits;
  /** Code to convert at once (the Code tab's "Convert it"). */
  initialHtml?: string;
};

/** Error codes and note codes are keys of `storeEditor.paste`; the generated key type is too narrow for them. */
type Translator = { (key: string, values?: Record<string, string | number>): string; raw(key: string): unknown; has(key: string): boolean };

/** Longer than this, a line says the page is a big one. */
const SLOW_MS = 6000;
/** Product ticks settle this long before the page is converted again. */
const PICK_DELAY = 900;
const MAX_GRID_PRODUCTS = 24;

type Options = Pick<CodeImportInput, "useStoreProducts" | "productIds" | "buyProductId">;

/**
 * Paste code (ROADMAP F-119e, code-blocks design §5): paste or drop a page,
 * see what it becomes, choose the parts, add them. It writes nothing itself:
 * `importHtml` converts on the server and `onAdd` puts the parts in place. The
 * pasted page is never drawn here, only the server's cleaned preview.
 *
 * Works in any host that has the `storeEditor` messages; load it lazily.
 */
export default function PasteCodeDialog(props: PasteCodeDialogProps) {
  const { open, onOpenChange } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Mounted per opening: every paste starts clean. */}
      {open && <PasteFlow {...props} />}
    </Dialog>
  );
}

function PasteFlow({ onOpenChange, mode, importHtml, locale, catalog, site, onAdd, limits, initialHtml = "" }: PasteCodeDialogProps) {
  const t = useTranslations("storeEditor.paste") as unknown as Translator;
  const tErrors = useTranslations("storeEditor.errors");
  const [html, setHtml] = useState(initialHtml);
  const [view, setView] = useState<ConvertedPage | null>(null);
  const [ticks, setTicks] = useState<ReadonlySet<string>>(new Set());
  const [options, setOptions] = useState<Options>({});
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  // The options the shown result was made with: a failed run goes back to them.
  const applied = useRef<Options>({});
  // Only the newest run's answer counts.
  const run = useRef(0);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      run.current += 1;
      clearTimeout(pending.current);
    },
    [],
  );

  const convert = async (next: Options, before: ConvertedPage | null) => {
    const id = ++run.current;
    setError(null);
    if (isPasteTooLarge(html)) return setError(t("errors.too_large", { kb: IMPORT_MAX_BYTES / 1024 }));
    setBusy(true);
    let result: Awaited<ReturnType<typeof importHtml>>;
    try {
      result = await importHtml({ html, locale, ...next });
    } catch {
      result = { success: false, error: "generic" };
    }
    if (id !== run.current) return;
    setBusy(false);
    if (!result.success || !result.data.ok) {
      setOptions(applied.current);
      setError(importErrorText(t, (key) => tErrors(key), result));
      return;
    }
    const page = result.data;
    applied.current = next;
    setOptions(next);
    setView(page);
    setTicks((ticks) => (before ? keepTicks(ticks, before.sections, page.sections) : defaultTicks(page.sections)));
    if (!before) setName((current) => current || page.title.slice(0, 80));
  };

  const check = () => {
    if (!html.trim()) return setError(t("errors.empty"));
    applied.current = {};
    void convert({}, null);
  };

  // "Convert it" in the Code tab: the page is already here.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !initialHtml.trim()) return;
    started.current = true;
    check();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on opening
  }, []);

  /** Converts the same page again with other product choices; list ticks wait for the seller to finish. */
  const changeOptions = (patch: Options, delay = 0) => {
    const next = { ...options, ...patch };
    setOptions(next);
    run.current += 1;
    setBusy(true);
    clearTimeout(pending.current);
    pending.current = setTimeout(() => void convert(next, view), delay);
  };

  const back = () => {
    run.current += 1;
    clearTimeout(pending.current);
    setBusy(false);
    setView(null);
    setOptions({});
    setError(null);
  };

  const chosen = useMemo(() => view?.sections.filter((s) => ticks.has(s.key) && canAddPart(s)) ?? [], [view, ticks]);
  const tooMany = limits && chosen.length > limits.sections ? t("result.tooManySections", { count: Math.max(0, limits.sections) }) : null;
  const tooBig = limits && !tooMany && partsBytes(chosen) > limits.codeBytes ? t("result.tooMuchCode") : null;
  const blocked = tooMany ?? tooBig;

  const add = async () => {
    if (!chosen.length || blocked || busy || adding) return;
    setAdding(true);
    setError(null);
    let result: PasteAddResult;
    try {
      result = await onAdd(chosen, mode === "page" ? { name: name.trim() } : undefined);
    } catch {
      result = { ok: false, message: tErrors("generic") };
    }
    setAdding(false);
    if (result.ok) onOpenChange(false);
    else setError(result.message);
  };

  return (
    <DialogContent
      closeLabel={t("close")}
      // A click outside never throws a pasted page away; Escape and the close button do.
      onInteractOutside={(event) => html && event.preventDefault()}
      className={cn(
        "flex flex-col gap-0 overflow-hidden p-0 max-sm:inset-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:border-0 rtl:max-sm:translate-x-0",
        view ? "sm:h-[min(880px,calc(100dvh-2rem))] sm:max-w-6xl" : "sm:max-w-2xl",
      )}
    >
      <DialogHeader className="shrink-0 gap-1 border-b px-5 py-4 pe-12 text-start">
        <DialogTitle className="text-base">{t(`title.${mode}`)}</DialogTitle>
        <DialogDescription className="text-xs">{t(view ? "result.intro" : "intro")}</DialogDescription>
      </DialogHeader>
      {view ? (
        <PasteResult
          view={view}
          locale={locale}
          ticks={ticks}
          onTick={(key, on) =>
            setTicks((prev) => {
              const next = new Set(prev);
              if (on) next.add(key);
              else next.delete(key);
              return next;
            })
          }
          mode={mode}
          name={name}
          onName={setName}
          products={catalog.products}
          options={options}
          onOptions={changeOptions}
          busy={busy}
          adding={adding}
          error={error ?? blocked}
          canAdd={chosen.length > 0 && !blocked && (mode !== "page" || name.trim() !== "")}
          chosen={chosen.length}
          onBack={back}
          onAdd={() => void add()}
          renderPreview={(width) => <ImportPreview sections={chosen} site={site} locale={locale} width={width} title={t("result.preview")} />}
        />
      ) : (
        <PasteInput html={html} onHtml={setHtml} busy={busy} error={error} onError={setError} onCheck={check} storeName={site.store.name} siteLocale={site.defaultLocale} />
      )}
    </DialogContent>
  );
}

function importErrorText(
  t: Translator,
  editorError: (key: EditorErrorKey) => string,
  result: { success: false; error: EditorErrorKey } | { success: true; data: CodeImportView },
): string {
  if (!result.success) return editorError(result.error);
  if (result.data.ok) return "";
  const key = `errors.${result.data.code}`;
  return t.has(key) ? t(key, result.data.params) : editorError("generic");
}

// ---------------------------------------------------------------------------
// Step 1: the code
// ---------------------------------------------------------------------------

export function PasteInput({
  html,
  onHtml,
  busy,
  error,
  onError,
  onCheck,
  storeName,
  siteLocale,
}: {
  html: string;
  onHtml: (html: string) => void;
  busy: boolean;
  error: string | null;
  onError: (message: string | null) => void;
  onCheck: () => void;
  storeName: string;
  /** The store's main language: the prompt asks for a page in it. */
  siteLocale: SiteLocale;
}) {
  const t = useTranslations("storeEditor.paste") as unknown as Translator;
  const file = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const slow = useSlow(busy);

  const read = async (picked: File | undefined) => {
    if (!picked) return;
    if (!isPasteFile(picked.name)) return onError(t("errors.file_type"));
    if (picked.size > IMPORT_MAX_BYTES) return onError(t("errors.too_large", { kb: IMPORT_MAX_BYTES / 1024 }));
    try {
      onHtml(await picked.text());
      onError(null);
    } catch {
      onError(t("errors.file_unreadable"));
    }
  };

  return (
    <>
      <div
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4"
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes("Files")) return;
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={(event) => !event.currentTarget.contains(event.relatedTarget as globalThis.Node | null) && setOver(false)}
        onDrop={(event) => {
          if (!event.dataTransfer.files.length) return;
          event.preventDefault();
          setOver(false);
          if (!busy) void read(event.dataTransfer.files[0]);
        }}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="paste-code-html">{t("input.label")}</Label>
            <input
              ref={file}
              type="file"
              accept={PASTE_FILE_TYPES}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(event) => {
                void read(event.target.files?.[0]);
                // The same file can be chosen again after a change.
                event.target.value = "";
              }}
            />
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => file.current?.click()}>
              <FileUp aria-hidden />
              {t("input.file")}
            </Button>
          </div>
          <textarea
            id="paste-code-html"
            autoFocus
            dir="ltr"
            value={html}
            readOnly={busy}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            placeholder={t.raw("input.placeholder") as string}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "paste-code-error" : undefined}
            onChange={(event) => {
              onHtml(event.target.value);
              if (error) onError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                onCheck();
              }
            }}
            className={cn(
              "block h-[34dvh] min-h-40 w-full resize-none rounded-xl border border-input bg-muted/40 p-3 text-left font-mono text-xs leading-relaxed outline-none placeholder:text-left placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20 max-sm:text-base sm:h-64",
              over && "border-dashed border-primary bg-primary/5",
              error && "border-destructive",
            )}
          />
          {error && <ErrorLine id="paste-code-error">{error}</ErrorLine>}
        </div>
        <PromptBox storeName={storeName} siteLocale={siteLocale} />
      </div>
      <Footer>
        <p className="min-w-0 flex-1 text-xs text-muted-foreground max-sm:w-full max-sm:flex-none max-sm:empty:hidden" aria-live="polite">
          {busy ? t(slow ? "input.slow" : "input.checking") : ""}
        </p>
        <Button type="button" onClick={onCheck} disabled={busy || !html.trim()} className="max-sm:flex-1">
          {busy && <Loader2 className="animate-spin" aria-hidden />}
          {t("input.check")}
        </Button>
      </Footer>
    </>
  );
}

/** "Copy prompt for ChatGPT": our rules for the page, with one line the seller writes. */
function PromptBox({ storeName, siteLocale }: { storeName: string; siteLocale: SiteLocale }) {
  const t = useTranslations("storeEditor.paste") as unknown as Translator;
  const [page, setPage] = useState(() => t("prompt.page"));
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  useEffect(() => {
    if (copied !== "yes") return;
    const timer = setTimeout(() => setCopied(null), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  const text = fillPrompt(t.raw("prompt.text") as string, {
    store: storeName,
    page: page.trim() || t("prompt.page"),
    language: t.raw(`prompt.language.${siteLocale}`) as string,
    buy: t.raw(`prompt.buy.${siteLocale}`) as string,
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  };
  return (
    <section className="space-y-3 rounded-xl border bg-muted/30 p-4" aria-labelledby="paste-prompt-title">
      <div className="space-y-0.5">
        <h3 id="paste-prompt-title" className="text-sm font-semibold">
          {t("prompt.title")}
        </h3>
        <p className="text-xs text-muted-foreground">{t("prompt.body")}</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="paste-prompt-page" className="text-xs">
          {t("prompt.label")}
        </Label>
        <div className="flex gap-2 max-sm:flex-col">
          <Input id="paste-prompt-page" value={page} maxLength={300} onChange={(event) => setPage(event.target.value)} className="bg-background" />
          <Button type="button" variant="outline" onClick={() => void copy()} className="shrink-0">
            {copied === "yes" ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span aria-live="polite">{t(copied === "yes" ? "prompt.copied" : "prompt.copy")}</span>
          </Button>
        </div>
      </div>
      {/* The browser refused: the seller copies it by hand. */}
      {copied === "no" && (
        <div className="space-y-1.5">
          <p className="text-xs">{t("prompt.byHand")}</p>
          <textarea readOnly value={text} rows={5} dir="auto" onFocus={(event) => event.target.select()} aria-label={t("prompt.copy")} className="w-full rounded-lg border bg-background p-2 text-xs" />
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Step 2: what it becomes
// ---------------------------------------------------------------------------

export function PasteResult({
  view,
  locale,
  ticks,
  onTick,
  mode,
  name,
  onName,
  products,
  options,
  onOptions,
  busy,
  adding,
  error,
  canAdd,
  chosen,
  onBack,
  onAdd,
  renderPreview,
}: {
  view: ConvertedPage;
  /** The site language being edited: a page in the other one is edited there. */
  locale: SiteLocale;
  ticks: ReadonlySet<string>;
  onTick: (key: string, on: boolean) => void;
  mode: PasteMode;
  name: string;
  onName: (name: string) => void;
  products: readonly EditorProduct[];
  options: Options;
  onOptions: (patch: Options, delay?: number) => void;
  /** The page is being converted again (a product choice changed). */
  busy: boolean;
  adding: boolean;
  error: string | null;
  canAdd: boolean;
  chosen: number;
  onBack: () => void;
  onAdd: () => void;
  renderPreview: (width: PreviewWidth) => ReactNode;
}) {
  const t = useTranslations("storeEditor.paste") as unknown as Translator;
  const tCode = useTranslations("storeEditor.code") as unknown as CodeIssueTranslator;
  const [width, setWidth] = useState<PreviewWidth>("phone");
  // Phones show one side at a time.
  const [side, setSide] = useState<"parts" | "preview">("parts");
  const found = productChoices(view.sections);
  const choices = { grid: found.grid && products.length > 0, buy: found.buy && products.length > 0 };
  const notes = groupNotes(view, ticks, choices);

  return (
    <>
      <div className="shrink-0 px-5 pt-3 md:hidden">
        <SegmentedControl value={side} onValueChange={(value) => setSide(value as typeof side)} aria-label={t("result.sides")}>
          <SegmentedControlItem value="parts">{t("result.parts")}</SegmentedControlItem>
          <SegmentedControlItem value="preview">{t("result.preview")}</SegmentedControlItem>
        </SegmentedControl>
      </div>
      <div className="grid min-h-0 flex-1 md:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
        <div className={cn("min-h-0 space-y-5 overflow-y-auto px-5 py-4", side !== "parts" && "max-md:hidden")}>
          {mode === "page" && (
            <div className="space-y-1.5">
              <Label htmlFor="paste-page-name">{t("result.pageName")}</Label>
              <Input id="paste-page-name" value={name} maxLength={80} onChange={(event) => onName(event.target.value)} />
            </div>
          )}

          <section className="space-y-2" aria-labelledby="paste-parts-title">
            <h3 id="paste-parts-title" className="text-sm font-semibold">
              {t("result.choose")}
            </h3>
            <ul className="space-y-1.5">
              {view.sections.map((section) => {
                const offered = canAddPart(section);
                const id = `paste-part-${section.key}`;
                const issue = section.issues[0];
                const why = !offered && issue ? `${t("result.cantAdd")} ${codeIssueLine(tCode, issue)}` : section.kind === "section" ? null : t(`result.${section.kind}`);
                return (
                  <li key={section.key} className={cn("flex items-start gap-2.5 rounded-xl border p-3", offered && ticks.has(section.key) && "border-primary/50 bg-primary/5", !offered && "bg-muted/40")}>
                    <Checkbox
                      id={id}
                      checked={offered && ticks.has(section.key)}
                      disabled={!offered}
                      aria-describedby={why ? `${id}-why` : undefined}
                      onCheckedChange={(value) => onTick(section.key, value === true)}
                      className="mt-0.5 border-muted-foreground/50"
                    />
                    <div className="min-w-0 flex-1">
                      <Label htmlFor={id} className="block cursor-pointer truncate leading-5">
                        <bdi>{section.name}</bdi>
                      </Label>
                      {why && (
                        <p id={`${id}-why`} className={cn("mt-0.5 text-xs", offered ? "text-muted-foreground" : "text-destructive")}>
                          {why}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {(choices.grid || choices.buy) && <ProductChoices choices={choices} view={view} products={products} options={options} onOptions={onOptions} />}

          {view.locale !== locale && <p className="rounded-xl bg-muted/60 p-3 text-xs leading-relaxed">{t(`result.writtenIn.${view.locale}`)}</p>}

          <Notes notes={notes} />
        </div>

        <div className={cn("flex min-h-0 flex-col bg-muted/40 md:border-s", side !== "preview" && "max-md:hidden")}>
          <div className="flex shrink-0 items-center justify-between gap-2 px-4 py-2.5">
            <p className="flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground" aria-live="polite">
              {busy ? (
                <>
                  <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
                  {t("result.updating")}
                </>
              ) : (
                t("result.previewHint")
              )}
            </p>
            <SegmentedControl value={width} onValueChange={(value) => setWidth(value as PreviewWidth)} aria-label={t("result.width")} className="w-auto">
              <SegmentedControlItem value="phone" aria-label={t("result.phone")} title={t("result.phone")}>
                <Smartphone className="size-4" aria-hidden />
              </SegmentedControlItem>
              <SegmentedControlItem value="desktop" aria-label={t("result.desktop")} title={t("result.desktop")}>
                <Monitor className="size-4" aria-hidden />
              </SegmentedControlItem>
            </SegmentedControl>
          </div>
          <div className={cn("min-h-0 flex-1 px-4 pb-4 transition-opacity max-md:min-h-[50dvh]", busy && "opacity-60")}>
            {chosen > 0 ? (
              <div className={cn("mx-auto size-full overflow-hidden rounded-xl border bg-white shadow-sm", width === "phone" && "max-w-[392px]")}>{renderPreview(width)}</div>
            ) : (
              <p className="grid size-full place-items-center rounded-xl border border-dashed px-6 text-center text-sm text-muted-foreground">{t("result.noneChosen")}</p>
            )}
          </div>
        </div>
      </div>
      <Footer>
        {error && <ErrorLine className="flex-1 max-sm:w-full max-sm:flex-none">{error}</ErrorLine>}
        <div className={cn("flex gap-2 max-sm:w-full", !error && "ms-auto")}>
          <Button type="button" variant="outline" onClick={onBack} disabled={adding}>
            {t("result.back")}
          </Button>
          <Button type="button" onClick={onAdd} disabled={!canAdd || busy || adding} className="max-sm:flex-1">
            {adding ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />}
            {t(`result.add.${mode}`, { count: chosen })}
          </Button>
        </div>
      </Footer>
    </>
  );
}

function ProductChoices({
  choices,
  view,
  products,
  options,
  onOptions,
}: {
  choices: { grid: boolean; buy: boolean };
  view: ConvertedPage;
  products: readonly EditorProduct[];
  options: Options;
  onOptions: (patch: Options, delay?: number) => void;
}) {
  const t = useTranslations("storeEditor.paste") as unknown as Translator;
  const uiLocale = useLocale();
  const title = (product: EditorProduct) => (uiLocale === "en" ? product.title.en || product.title.ar : product.title.ar || product.title.en);
  const on = options.useStoreProducts ?? view.sections.some((s) => s.uses.storeProducts);
  const picked = options.productIds ?? view.productIds;
  return (
    <section className="space-y-3" aria-labelledby="paste-products-title">
      <h3 id="paste-products-title" className="text-sm font-semibold">
        {t("products.title")}
      </h3>
      {choices.buy && (
        <div className="space-y-1.5">
          <Label htmlFor="paste-buy-product">{t("products.buy")}</Label>
          <select
            id="paste-buy-product"
            value={options.buyProductId ?? ""}
            onChange={(event) => onOptions({ buyProductId: event.target.value || undefined })}
            className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring max-sm:h-11 max-sm:text-base"
          >
            <option value="">{t("products.buyNone")}</option>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {title(product)}
              </option>
            ))}
          </select>
        </div>
      )}
      {choices.grid && (
        <div className="space-y-2 rounded-xl border p-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-0.5">
              <Label htmlFor="paste-grid">{t("products.grid")}</Label>
              <p className="text-xs text-muted-foreground">{t("products.gridHint")}</p>
            </div>
            <Switch id="paste-grid" checked={on} onCheckedChange={(value) => onOptions({ useStoreProducts: value })} />
          </div>
          {on && <ProductList products={products} title={title} picked={picked} onPicked={(productIds) => onOptions({ useStoreProducts: true, productIds }, PICK_DELAY)} />}
        </div>
      )}
    </section>
  );
}

/** Which products the page's grid shows: ticked ones, in the order they were ticked. */
function ProductList({
  products,
  title,
  picked,
  onPicked,
}: {
  products: readonly EditorProduct[];
  title: (product: EditorProduct) => string;
  picked: readonly string[];
  onPicked: (ids: string[]) => void;
}) {
  const t = useTranslations("storeEditor.paste") as unknown as Translator;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = products.filter((p) => !needle || `${p.title.ar} ${p.title.en}`.toLowerCase().includes(needle)).slice(0, 30);
  return (
    <div className="space-y-2 border-t pt-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 rounded-md py-1 text-start text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex-1">{t("products.choose", { count: picked.length })}</span>
        <ChevronDown className={cn("size-4 transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <>
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("products.search")} aria-label={t("products.search")} />
          <ul className="max-h-52 space-y-0.5 overflow-y-auto">
            {shown.map((product) => {
              const on = picked.includes(product.id);
              // At least one stays; the list setting holds 24.
              const locked = on ? picked.length === 1 : picked.length >= MAX_GRID_PRODUCTS;
              return (
                <li key={product.id}>
                  <label className={cn("flex cursor-pointer items-center gap-2 rounded-lg p-1.5 text-sm hover:bg-muted", locked && "cursor-default opacity-60")}>
                    <Checkbox className="border-muted-foreground/50" checked={on} disabled={locked} onCheckedChange={(value) => onPicked(value === true ? [...picked, product.id] : picked.filter((id) => id !== product.id))} />
                    {product.image ? (
                      // eslint-disable-next-line @next/next/no-img-element -- a small remote thumbnail in a dialog
                      <img src={product.image} alt="" loading="lazy" className="size-8 shrink-0 rounded-md object-cover" />
                    ) : (
                      <span className="size-8 shrink-0 rounded-md bg-muted" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1 truncate">{title(product)}</span>
                  </label>
                </li>
              );
            })}
            {shown.length === 0 && <li className="py-3 text-center text-xs text-muted-foreground">{t("products.none")}</li>}
          </ul>
        </>
      )}
    </div>
  );
}

function Notes({ notes }: { notes: ReturnType<typeof groupNotes> }) {
  const t = useTranslations("storeEditor.paste") as unknown as Translator;
  return (
    <>
      {notes.fix.length > 0 && (
        <section className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3" aria-labelledby="paste-fix-title">
          <h3 id="paste-fix-title" className="flex items-center gap-1.5 text-sm font-semibold">
            <TriangleAlert className="size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
            {t("notes.fix")}
          </h3>
          <NoteLines lines={notes.fix} />
        </section>
      )}
      {(["look", "done"] as const).map(
        (group) =>
          notes[group].length > 0 && (
            <details key={group} className="group rounded-xl border px-3 py-2.5">
              <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                <span className="flex-1">{t(`notes.${group}`)}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{notes[group].length}</span>
                <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <div className="pt-2">
                <NoteLines lines={notes[group]} />
              </div>
            </details>
          ),
      )}
    </>
  );
}

function NoteLines({ lines }: { lines: readonly NoteLine[] }) {
  const t = useTranslations("storeEditor.paste") as unknown as Translator;
  return (
    <ul className="space-y-2">
      {lines.map((line) => (
        <li key={line.code} className="text-xs leading-relaxed">
          {t(`note.${line.code}`, { count: line.count, names: line.names })}
          {line.sections.length > 0 && (
            <span className="block truncate text-muted-foreground">
              <bdi>{line.sections.join(" · ")}</bdi>
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

// ---------------------------------------------------------------------------

function ErrorLine({ id, className, children }: { id?: string; className?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className={cn("flex min-w-0 items-start gap-1.5 text-xs leading-relaxed text-destructive", className)}>
      <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="flex shrink-0 items-center gap-3 border-t px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:flex-wrap">{children}</div>;
}

function useSlow(busy: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [busy]);
  return slow;
}
