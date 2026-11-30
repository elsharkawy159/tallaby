"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@workspace/ui/components/alert-dialog";
import { Note, SellerButton, Tag } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { BULK_LIMITS } from "./from-file/from-file.dto";
// import { MAX_BULK_IMPORT_URLS } from "./parse-product-import.types"; // back with the Add by link card
import { useProductsHref } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";

const CARD =
  "group relative flex h-full w-full flex-col items-start gap-2.5 rounded-[20px] border-[1.5px] border-(--s-line) bg-(--s-surface) p-6 text-start shadow-(--s-shadow-card) motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500 motion-safe:fill-mode-backwards max-[900px]:p-5";
const CARD_ACTIVE =
  "cursor-pointer transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-(--s-primary) hover:shadow-[0_12px_32px_rgba(20,81,99,.10)] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-(--s-focus)";

function CardBody({
  image,
  title,
  body,
  meta,
  badge,
  arrow = true,
}: {
  /** Decorative card picture (docs/dashboard-photos.md §3.2). */
  image: string;
  title: string;
  body: string;
  meta?: string;
  badge?: ReactNode;
  arrow?: boolean;
}) {
  return (
    <>
      {badge && <span className="absolute end-5 top-5">{badge}</span>}
      <Image src={image} alt="" aria-hidden width={72} height={72} className="mb-1.5 size-[72px] select-none" />
      <b className="text-base font-bold text-(--s-ink)">{title}</b>
      <small className="flex-1 text-[13px] leading-[1.75] text-pretty text-(--s-muted)">{body}</small>
      {meta && (
        <span className="mt-1 flex w-full items-center justify-between gap-2 border-t border-(--s-line) pt-3.5 text-xs text-(--s-faint)">
          <span>{meta}</span>
          {arrow && (
            <ArrowLeft
              className="size-4 shrink-0 text-primary-ink transition-transform duration-200 group-hover:-translate-x-[3px] ltr:rotate-180 ltr:group-hover:translate-x-[3px]"
              aria-hidden
            />
          )}
        </span>
      )}
    </>
  );
}

/** First step of adding a product: AI, product links, a file, or the form by hand. Layout only; useAddMethod holds the behaviour. */
export function AddMethodChooser({
  aiEnabled,
  draftStored,
  onPick,
  onDeleteDraft,
}: {
  aiEnabled: boolean;
  draftStored: boolean;
  onPick: (method: "ai" | "url" | "manual") => void;
  /** Forget the stored draft; the note then goes away. */
  onDeleteDraft: () => void;
}) {
  const t = useTranslations("productForm.method");
  const tCommon = useTranslations("common");
  const productsHref = useProductsHref();

  return (
    <div className="flex min-h-[calc(100dvh-68px)] flex-col max-[600px]:min-h-[calc(100dvh-60px)]">
      <div className="m-auto flex w-full max-w-[1160px] flex-col gap-8 px-6 py-12 max-[900px]:gap-[22px] max-[900px]:px-4 max-[900px]:py-7">
        <div className="flex flex-col items-center gap-2.5 text-center motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-500">
          <h1 id="add-method-title" tabIndex={-1} className="text-[26px] leading-normal font-bold text-balance text-(--s-ink) outline-none max-[640px]:text-[21px]">
            {t("title")}
          </h1>
          <p className="max-w-[520px] text-sm text-pretty text-(--s-muted)">{t("description")}</p>
        </div>

        {draftStored && (
          <Note tone="amber">
            <span className="block">{t("draftNote")}</span>
            <span className="mt-2 flex flex-wrap gap-2">
              <SellerButton type="button" variant="outline" size="sm" onClick={() => onPick("manual")}>
                {t("draftContinue")}
              </SellerButton>
              {/* Asks first, like the form's "Clear": it deletes the seller's work. */}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <button
                    type="button"
                    className="h-9 cursor-pointer rounded-full px-3.5 text-[13px] font-bold text-destructive transition-colors duration-150 hover:bg-destructive-soft max-[600px]:h-10"
                  >
                    {t("draftDelete")}
                  </button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t("draftDeleteTitle")}</AlertDialogTitle>
                    <AlertDialogDescription>{t("draftDeleteBody")}</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{tCommon("cancel")}</AlertDialogCancel>
                    <AlertDialogAction onClick={onDeleteDraft} className="bg-destructive text-white hover:bg-destructive/90">
                      {t("draftDelete")}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </span>
          </Note>
        )}

        <ul aria-label={t("label")} className="grid grid-cols-4 gap-4 max-[1100px]:grid-cols-2 max-[640px]:grid-cols-1">
          <li>
            {aiEnabled ? (
              <button type="button" className={cn(CARD, CARD_ACTIVE, "border-(--s-primary)/40")} onClick={() => onPick("ai")}>
                <CardBody
                  image="/illustrations/features/add-ai.png"
                  title={t("aiTitle")}
                  body={t("aiBody")}
                  meta={t("aiMeta")}
                  badge={<span className="rounded-full bg-accent-soft px-2.5 text-[11px] leading-6 font-semibold text-accent-ink">{t("aiBadge")}</span>}
                />
              </button>
            ) : (
              <div className={cn(CARD, "opacity-80")}>
                <CardBody
                  image="/illustrations/features/add-ai.png"
                  title={t("aiTitle")}
                  body={t("aiOffBody")}
                  badge={<Tag tone="muted">{t("aiOffTag")}</Tag>}
                  arrow={false}
                />
              </div>
            )}
          </li>
          {/* Add by link is off until the import load issue is fixed (owner, 2026-11-30); /api/fetch-product refuses too.
          <li>
            <button type="button" className={cn(CARD, CARD_ACTIVE, "[animation-delay:60ms]")} onClick={() => onPick("url")}>
              <CardBody image="/illustrations/features/add-url.png" title={t("urlTitle")} body={t("urlBody")} meta={t("urlMeta", { max: MAX_BULK_IMPORT_URLS })} />
            </button>
          </li>
          */}
          <li>
            <Link href={productsHref("/add/from-file")} className={cn(CARD, CARD_ACTIVE, "[animation-delay:120ms]")}>
              <CardBody image="/illustrations/features/add-file.png" title={t("fileTitle")} body={t("fileBody")} meta={t("fileMeta", { products: BULK_LIMITS.maxProducts })} />
            </Link>
          </li>
          <li>
            <button type="button" className={cn(CARD, CARD_ACTIVE, "[animation-delay:180ms]")} onClick={() => onPick("manual")}>
              <CardBody image="/illustrations/features/add-manual.png" title={t("manualTitle")} body={t("manualBody")} meta={t("manualMeta")} />
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
}
