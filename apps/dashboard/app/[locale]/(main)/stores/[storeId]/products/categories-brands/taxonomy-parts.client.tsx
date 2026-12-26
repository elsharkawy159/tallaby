"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { LoaderCircle, Trash2, Upload } from "lucide-react";

import { Button } from "@workspace/ui/components/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { FieldHint, SMALL_BUTTON_CLASS } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { useProductStoreId } from "@/app/[locale]/(main)/stores/[storeId]/products/_components/product-store.client";
import { SELLER_IMAGE_ACCEPT_ATTR, useSellerUpload } from "@/components/inputs/use-seller-upload";
import { RemoteImage } from "@/components/media/remote-image";
import { TutorialVideoButton } from "@/components/tutorials/tutorial-video-button.client";
import { cn, getPublicUrl } from "@/lib/utils";
import { TAXONOMY_MAX_ITEMS, type TaxonomyErrorKey, type TaxonomyKind } from "./categories-brands.dto";
import { TAXONOMY_IMAGE_BUCKET, TAXONOMY_UPLOAD_FOLDER } from "./categories-brands.lib";

/** What the Products › Categories and Products › Brands pages share. */

export const TAXONOMY_KEY: Record<TaxonomyKind, "categories" | "brands"> = { category: "categories", brand: "brands" };

/** The page's title with how many items the list has. */
export function TaxonomyHeader({ kind, count }: { kind: TaxonomyKind; count: number }) {
  const t = useTranslations("categoriesBrands");
  const k = TAXONOMY_KEY[kind];
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 text-[clamp(22px,2.4vw,28px)] font-bold leading-[1.35] text-(--s-ink)">
          {t(`${k}.pageTitle`)}
          <span className="rounded-full bg-primary-soft px-2.5 py-0.5 font-montserrat text-sm font-bold tabular-nums text-primary-ink">{count}</span>
        </h1>
        <p className="mt-0.5 text-pretty text-(length:--s-fs-lead) leading-[1.7] text-(--s-muted) max-[600px]:text-[13.5px]">{t(`${k}.pageSubtitle`)}</p>
      </div>
      {kind === "category" && <TutorialVideoButton video="T-12" className="mt-1.5" />}
    </header>
  );
}

export function useTaxonomyError(kind: TaxonomyKind) {
  const t = useTranslations("categoriesBrands.errors");
  return (error: TaxonomyErrorKey): void => {
    toast.error(t(error, { max: TAXONOMY_MAX_ITEMS[kind] }));
  };
}

/** "Sort A–Z" asks first: it replaces the seller's own order. */
export function SortAzDialog({ open, onOpenChange, onConfirm }: { open: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void }) {
  const t = useTranslations("categoriesBrands");
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("sortAzConfirmTitle")}</AlertDialogTitle>
          <AlertDialogDescription>{t("sortAzConfirmBody")}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{t("sortAzConfirm")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ItemImage({ kind, item, className }: { kind: TaxonomyKind; item: { name: string; image: string | null }; className?: string }) {
  const src = item.image ? getPublicUrl(item.image, TAXONOMY_IMAGE_BUCKET[kind]) : "";
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted text-sm font-semibold text-muted-foreground",
        className,
      )}
    >
      {src ? <RemoteImage src={src} alt="" width={40} height={40} className="size-full object-contain" /> : item.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** Upload, change or remove an item's image (value: public URL, pack path or null). */
export function ImageField({
  kind,
  name,
  value,
  onChange,
  onBusyChange,
  disabled,
}: {
  kind: TaxonomyKind;
  name: string;
  value: string | null;
  onChange: (value: string | null) => void;
  onBusyChange: (busy: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("categoriesBrands");
  const inputRef = useRef<HTMLInputElement>(null);
  const productsStoreId = useProductStoreId();
  const { upload, isUploading } = useSellerUpload({ folder: TAXONOMY_UPLOAD_FOLDER, kind: "catalog", productsStoreId });
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => onBusyChange(isUploading), [isUploading, onBusyChange]);

  const pick = async (file: File) => {
    const blob = URL.createObjectURL(file);
    setPreview(blob);
    const url = await upload(file);
    if (url) onChange(url);
    setPreview(null);
    URL.revokeObjectURL(blob);
  };

  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-medium">{t("image")}</span>
      <div className="flex items-center gap-3">
        <div className="relative">
          <ItemImage kind={kind} item={{ name: name || "?", image: preview ?? value }} className="size-16 text-lg" />
          {isUploading && (
            <div className="absolute inset-0 grid place-items-center rounded-lg bg-black/40">
              <LoaderCircle className="size-5 animate-spin text-white" />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="neutral"
              className={SMALL_BUTTON_CLASS}
              disabled={disabled || isUploading}
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="size-4" />
              {value ? t("changeImage") : t("uploadImage")}
            </Button>
            {value && (
              <Button
                type="button"
                variant="soft"
                className={cn(SMALL_BUTTON_CLASS, "text-destructive hover:bg-destructive-soft hover:text-destructive")}
                disabled={disabled || isUploading}
                onClick={() => onChange(null)}
              >
                <Trash2 className="size-4" />
                {t("removeImage")}
              </Button>
            )}
          </div>
          <FieldHint>{t("imageHint")}</FieldHint>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={SELLER_IMAGE_ACCEPT_ATTR}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void pick(file);
          }}
        />
      </div>
    </div>
  );
}
