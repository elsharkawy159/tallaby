"use client";

import { Controller, useFieldArray, useFormContext, useFormState } from "react-hook-form";
import { useTranslations } from "next-intl";
import { MessageSquareQuote, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@workspace/ui/components/button";
import { Input } from "@workspace/ui/components/input";
import { Textarea } from "@workspace/ui/components/textarea";
import { IconButton } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { FIELD_CLASS, FieldError, FieldHint, SMALL_BUTTON_CLASS, TEXTAREA_CLASS } from "@/app/[locale]/(main)/stores/[storeId]/products/add/form-kit";
import { CollapsibleSection } from "../add/sections/collapsible-section";
import { useFieldError } from "../add/sections/fields";
import type { AddProductFormData } from "../add/add-product.schema";
import { REVIEW_COMMENT_MAX, REVIEWER_NAME_MAX, SELLER_REVIEWS_MAX } from "./social-proof.dto";

/**
 * Reviews the seller really received elsewhere (typed in, never generated). The
 * low-stock alert (F-34) is in the stock section; the visitors counter is in
 * Advanced settings (F-128b).
 */
export function SocialProofSection({ id = "sec-social-proof" }: { id?: string }) {
  const t = useTranslations("productForm.sections.socialProof");
  const form = useFormContext<AddProductFormData>();
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "sellerReviews", keyName: "key" });
  const { errors } = useFormState({ control: form.control, name: "sellerReviews" });

  return (
    <CollapsibleSection
      id={id}
      icon={MessageSquareQuote}
      title={t("title")}
      summary={fields.length ? t("summaryReviews", { count: fields.length }) : t("summaryNone")}
      summaryTone={fields.length ? "ok" : "muted"}
      filled={fields.length > 0}
      invalid={Boolean(errors.sellerReviews)}
    >
      <FieldHint>{t("reviewsHint")}</FieldHint>

      {fields.map((review, index) => (
        <ReviewRow key={review.key} index={index} onRemove={() => remove(index)} />
      ))}

      {fields.length < SELLER_REVIEWS_MAX && (
        <Button
          type="button"
          variant="neutral"
          className={cn(SMALL_BUTTON_CLASS, "w-fit")}
          onClick={() => append({ reviewerName: "", rating: 5, comment: "" })}
        >
          <Plus />
          {t("addReview")}
        </Button>
      )}
    </CollapsibleSection>
  );
}

function ReviewRow({ index, onRemove }: { index: number; onRemove: () => void }) {
  const t = useTranslations("productForm.sections.socialProof");
  const form = useFormContext<AddProductFormData>();
  const nameError = useFieldError(`sellerReviews.${index}.reviewerName`);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2.5 gap-y-2 rounded-2xl border border-(--s-line) bg-(--s-surface-2) p-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2.5">
        <Controller
          control={form.control}
          name={`sellerReviews.${index}.rating`}
          render={({ field }) => (
            <div role="radiogroup" aria-label={t("rating")} dir="ltr" className="flex">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={field.value === n}
                  aria-label={t("stars", { count: n })}
                  onClick={() => field.onChange(n)}
                  className="cursor-pointer rounded-md p-0.5 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <Star className={cn("size-[18px] max-[600px]:size-6", n <= (field.value ?? 0) ? "fill-amber-400 text-amber-400" : "text-(--s-field-strong)")} aria-hidden />
                </button>
              ))}
            </div>
          )}
        />
        <Input
          id={`review-name-${index}`}
          {...form.register(`sellerReviews.${index}.reviewerName`)}
          maxLength={REVIEWER_NAME_MAX}
          placeholder={t("reviewerNamePlaceholder")}
          aria-label={t("reviewerName")}
          aria-invalid={Boolean(nameError)}
          className={cn(FIELD_CLASS, "h-(--s-h-sm) min-w-0 flex-1 basis-40 sm:max-w-[220px] max-md:text-base")}
        />
      </div>
      <IconButton type="button" onClick={onRemove} aria-label={t("removeReview")} title={t("removeReview")} className="hover:text-destructive">
        <Trash2 aria-hidden />
      </IconButton>
      <div className="col-span-2 empty:hidden">
        <FieldError>{nameError}</FieldError>
      </div>
      <Textarea
        id={`review-comment-${index}`}
        {...form.register(`sellerReviews.${index}.comment`)}
        rows={2}
        maxLength={REVIEW_COMMENT_MAX}
        placeholder={t("commentPlaceholder")}
        aria-label={t("comment")}
        className={cn(TEXTAREA_CLASS, "col-span-2 min-h-[60px] max-md:text-base")}
      />
    </div>
  );
}
