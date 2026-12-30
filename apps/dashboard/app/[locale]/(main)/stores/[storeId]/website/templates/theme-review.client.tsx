"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Star } from "lucide-react";
import { THEME_REVIEW_BODY_MAX, THEME_REVIEW_STARS } from "@workspace/lib/theme-reviews";
import type { OwnThemeReview } from "@workspace/lib/theme-reviews/server";
import { Field, Modal, SellerButton, TextArea } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { cn } from "@/lib/utils";
import { loadThemeReview, submitThemeReview } from "./theme-review.server";

/**
 * "Rate this theme" on the current theme's card (ROADMAP.md F-122f). Shows only
 * once the store has published the theme. The review waits for our approval,
 * then shows on themes.tallaby.com with the store's name.
 */
export function ThemeReviewButton({ storeId, themeKey, name, readOnly }: { storeId: string; themeKey: string; name: string; readOnly: boolean }) {
  const t = useTranslations("themeReview");
  const [open, setOpen] = useState(false);
  const { data } = useQuery({
    queryKey: ["theme-review", storeId, themeKey],
    queryFn: async () => {
      const result = await loadThemeReview(storeId);
      if (!result.success) throw new Error(result.error);
      return result.data;
    },
    retry: 1,
  });
  if (data?.themeKey !== themeKey) return null;

  return (
    <>
      <SellerButton variant="outline" disabled={readOnly} onClick={() => setOpen(true)}>
        <Star aria-hidden />
        {data.review ? t("edit") : t("add")}
      </SellerButton>
      <Modal open={open} onOpenChange={setOpen} title={t("title", { name })} description={t("description")}>
        {/* Mounted per opening, so it starts from the saved review. */}
        <ReviewForm storeId={storeId} themeKey={themeKey} review={data.review} onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

function ReviewForm({ storeId, themeKey, review, onDone }: { storeId: string; themeKey: string; review: OwnThemeReview | null; onDone: () => void }) {
  const t = useTranslations("themeReview");
  const queryClient = useQueryClient();
  const id = useId();
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [body, setBody] = useState(review?.body ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const text = body.trim();
  const changed = rating !== (review?.rating ?? 0) || text !== (review?.body ?? "");

  const submit = () => {
    if (!rating || !text) {
      setError(t(rating ? "needText" : "needStars"));
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await submitThemeReview(storeId, { themeKey, rating, body: text });
      if (!result.success) {
        setError(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("sent"));
      void queryClient.invalidateQueries({ queryKey: ["theme-review"] });
      onDone();
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {review && <p className="rounded-2xl bg-(--s-tint) px-3.5 py-2.5 text-[13px] text-pretty text-(--s-body)">{t(`status.${review.status}`)}</p>}
      <fieldset disabled={isPending}>
        <legend className="mb-1 text-[13px] font-semibold text-(--s-ink)">{t("stars")}</legend>
        <div className="flex">
          {THEME_REVIEW_STARS.map((value) => (
            <label key={value} className="grid size-11 cursor-pointer place-items-center rounded-lg has-focus-visible:ring-2 has-focus-visible:ring-(--s-primary)">
              <input type="radio" name={`${id}-stars`} value={value} checked={rating === value} onChange={() => setRating(value)} className="sr-only" />
              <span className="sr-only">{t("starsOption", { count: value })}</span>
              <Star aria-hidden className={cn("size-7", value <= rating ? "fill-amber-400 text-amber-400" : "text-(--s-faint)")} />
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t("text")} hint={`${body.length}/${THEME_REVIEW_BODY_MAX}`} htmlFor={`${id}-text`}>
        <TextArea id={`${id}-text`} rows={5} dir="auto" maxLength={THEME_REVIEW_BODY_MAX} placeholder={t("placeholder")} value={body} onChange={(event) => setBody(event.target.value)} />
      </Field>
      {review?.reply && (
        <div className="rounded-2xl bg-(--s-tint) px-3.5 py-2.5 text-[13px] text-(--s-body)">
          <b className="mb-0.5 block text-xs font-bold text-(--s-ink)">{t("reply")}</b>
          <p dir="auto" className="whitespace-pre-line text-pretty">
            {review.reply}
          </p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-[13px] text-destructive">
          {error}
        </p>
      )}
      <SellerButton variant="solid" disabled={isPending || !changed} onClick={submit}>
        {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
        {t(isPending ? "sending" : "submit")}
      </SellerButton>
    </div>
  );
}
