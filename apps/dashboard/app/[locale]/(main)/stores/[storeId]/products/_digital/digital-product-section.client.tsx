"use client";

import { useEffect, useRef, useState } from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Download, FileText, LoaderCircle, Package, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Segmented, SellerButton } from "@/components/seller-ui";
import { putToSignedUrl } from "@/lib/uploads/put-signed.client";
import { FieldError, FieldHint, SectionCard } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { useFieldError } from "../add/sections/fields";
import type { AddProductFormData } from "../add/add-product.schema";
import { useProductStoreId } from "../_components/product-store.client";
import {
  DIGITAL_FILES_BUCKET,
  DIGITAL_FILES_MAX,
  DIGITAL_FILE_ACCEPT,
  digitalFileProblem,
  formatDigitalFileSize,
} from "./digital-files.lib";
import { createDigitalFileUploadUrl } from "./digital-files.server";
import type { ProductTypeValue } from "./digital-files.dto";

/** Section id: a missing file scrolls here (add-product.tsx). */
export const DIGITAL_FILES_SECTION_ID = "sec-digital-files";

type Uploading = { key: string; name: string; size: number; progress: number };

/**
 * The product's type (ROADMAP.md F-108a), a small switch in the basics card:
 * Physical (the default) or Digital. A digital product has no stock count, no
 * pre-order, no options and no shipping; switching back to Physical gives
 * those values back.
 */
export function ProductTypeSwitch() {
  const t = useTranslations("productForm.sections.digital");
  const form = useFormContext<AddProductFormData>();
  const productType = (useWatch({ control: form.control, name: "productType" }) ?? "physical") as ProductTypeValue;
  // What Physical had before Digital took it away; given back on the way back.
  const stash = useRef<Pick<AddProductFormData, "trackStock" | "preorderEnabled" | "preorderShipsAt" | "preorderShipsInDays" | "variants" | "variantTypes"> | null>(null);

  const setType = (next: ProductTypeValue) => {
    if (next === productType) return;
    const set = <K extends keyof AddProductFormData>(name: K, value: AddProductFormData[K]) =>
      form.setValue(name as never, value as never, { shouldDirty: true });
    if (next === "digital") {
      const values = form.getValues();
      stash.current = {
        trackStock: values.trackStock,
        preorderEnabled: values.preorderEnabled,
        preorderShipsAt: values.preorderShipsAt,
        preorderShipsInDays: values.preorderShipsInDays,
        variants: values.variants ?? [],
        variantTypes: values.variantTypes ?? [],
      };
      if ((values.variants ?? []).length > 0) toast.message(t("optionsRemoved"));
      set("trackStock", false);
      set("preorderEnabled", false);
      set("preorderShipsAt", null);
      set("preorderShipsInDays", null);
      set("variants", []);
      set("variantTypes", []);
    } else if (stash.current) {
      const saved = stash.current;
      set("trackStock", saved.trackStock);
      set("preorderEnabled", saved.preorderEnabled);
      set("preorderShipsAt", saved.preorderShipsAt);
      set("preorderShipsInDays", saved.preorderShipsInDays);
      set("variants", saved.variants);
      set("variantTypes", saved.variantTypes);
      stash.current = null;
    } else {
      // A product that was saved as digital: stock is counted again as a physical product.
      set("trackStock", true);
    }
    // The files stay in the form until save: saving as Physical deletes them.
    set("productType", next);
    form.clearErrors("digitalFiles");
  };

  return (
    <Segmented
      label={t("title")}
      value={productType}
      onChange={setType}
      options={[
        { value: "physical", label: t("physical") },
        { value: "digital", label: t("digital") },
      ]}
    />
  );
}

/** A digital product's files: they upload straight to private storage and are saved with the product. Nothing for a physical one. */
export function DigitalFilesSection({ onBusyChange }: { /** True while a file is uploading: the form waits before saving. */ onBusyChange?: (busy: boolean) => void }) {
  const t = useTranslations("productForm.sections.digital");
  const form = useFormContext<AddProductFormData>();
  const storeId = useProductStoreId();
  const digital = useWatch({ control: form.control, name: "productType" }) === "digital";
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "digitalFiles", keyName: "key" });
  const filesError = useFieldError("digitalFiles");
  const [uploading, setUploading] = useState<Uploading[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadOne = async (file: File) => {
    const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;
    setUploading((list) => [...list, { key, name: file.name, size: file.size, progress: 0 }]);
    try {
      const signed = await createDigitalFileUploadUrl(storeId, { name: file.name, size: file.size });
      if (!signed.success) throw new Error(signed.error);
      await putToSignedUrl({ bucket: DIGITAL_FILES_BUCKET, path: signed.path, token: signed.token, file }, (ratio) =>
        setUploading((list) => list.map((item) => (item.key === key ? { ...item, progress: ratio } : item))),
      );
      append({ path: signed.path, name: file.name, size: file.size, type: file.type || "" });
      form.clearErrors("digitalFiles");
    } catch (error) {
      console.error("Digital file upload failed:", error);
      toast.error(t("uploadFailed", { name: file.name }));
    } finally {
      setUploading((list) => list.filter((item) => item.key !== key));
    }
  };

  const addFiles = (list: FileList | null) => {
    if (!list?.length) return;
    let room = DIGITAL_FILES_MAX - fields.length - uploading.length;
    for (const file of Array.from(list)) {
      const problem = digitalFileProblem(file);
      if (problem) {
        toast.error(t(problem === "type" ? "badType" : problem === "size" ? "tooLarge" : "emptyFile", { name: file.name }));
        continue;
      }
      if (room <= 0) {
        toast.error(t("tooMany", { max: DIGITAL_FILES_MAX }));
        break;
      }
      room -= 1;
      void uploadOne(file);
    }
  };

  const busy = uploading.length > 0;
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  const full = fields.length + uploading.length >= DIGITAL_FILES_MAX;

  if (!digital) return null;

  return (
    <SectionCard
      id={DIGITAL_FILES_SECTION_ID}
      icon={Download}
      title={t("filesTitle")}
      description={t("digitalHint")}
      invalid={Boolean(filesError)}
      action={
        <SellerButton type="button" variant="mini" size="xs" disabled={full} onClick={() => inputRef.current?.click()}>
          <Plus aria-hidden />
          {t("addFiles")}
        </SellerButton>
      }
    >
        <div className="flex flex-col gap-2.5">
            <input
              ref={inputRef}
              type="file"
              multiple
              accept={DIGITAL_FILE_ACCEPT}
              className="hidden"
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
            />

          {fields.length === 0 && !busy ? (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-(--s-field) bg-(--s-surface) px-4 py-6 text-center transition-colors hover:border-(--s-primary)",
                filesError && "border-destructive/60",
              )}
            >
              <Package className="size-5 text-(--s-faint)" aria-hidden />
              <span className="text-[13px] font-semibold text-(--s-ink)">{t("emptyTitle")}</span>
              <span className="text-xs text-(--s-subtle)">{t("emptyHint")}</span>
            </button>
          ) : (
            <ul className="flex flex-col gap-2">
              {fields.map((file, index) => (
                <li key={file.key} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 py-2.5">
                  <FileText className="size-4 shrink-0 text-(--s-faint)" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-(--s-ink)" dir="auto">
                      {file.name}
                    </span>
                    <span className="block font-montserrat text-xs text-(--s-subtle)" dir="ltr">
                      {formatDigitalFileSize(file.size)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={t("removeFile", { name: file.name })}
                    title={t("removeFile", { name: file.name })}
                    className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-(--s-muted) transition-colors hover:bg-destructive-soft hover:text-destructive"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </li>
              ))}
              {uploading.map((item) => (
                <li key={item.key} className="flex items-center gap-3 rounded-2xl border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 py-2.5">
                  <LoaderCircle className="size-4 shrink-0 animate-spin text-(--s-faint)" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-(--s-ink)" dir="auto">
                      {item.name}
                    </span>
                    <span
                      className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-(--s-surface-2)"
                      role="progressbar"
                      aria-label={t("uploading", { name: item.name })}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(item.progress * 100)}
                    >
                      <span className="block h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.round(item.progress * 100)}%` }} />
                    </span>
                  </span>
                  <span className="shrink-0 font-montserrat text-xs tabular-nums text-(--s-subtle)" dir="ltr">
                    {Math.round(item.progress * 100)}%
                  </span>
                </li>
              ))}
            </ul>
          )}

          <FieldHint>{t("limits", { max: DIGITAL_FILES_MAX })}</FieldHint>
          <FieldError>{filesError}</FieldError>
        </div>
    </SectionCard>
  );
}
