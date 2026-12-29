"use client";

import { useId, useState } from "react";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { CHAT_REPORT_MAX, CHAT_REPORT_MIN, REVIEW_COMMENT_MAX, REVIEW_REPLY_MIN } from "@workspace/lib/freelancers";
import type { ProjectReview } from "@workspace/lib/freelancers/server";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { cn } from "@workspace/ui/lib/utils";
import { replyReview, reportReview, saveReview } from "@/actions/deals";
import { ActionErrorNote } from "@/components/action-error.client";
import { Button, Field, TextArea } from "@/components/ui";
import { useServerAction } from "@/lib/use-server-action.client";

const STARS = [1, 2, 3, 4, 5] as const;

/** The client's review. They can change it until the freelancer answers. */
export function ReviewForm({ projectId, saved }: { projectId: string; saved: ProjectReview | null }) {
  const t = useTranslations("deals.review");
  const tCommon = useTranslations("common");
  const tOverview = useTranslations("overview");
  const id = useId();
  const [stars, setStars] = useState(saved?.stars ?? 0);
  const [comment, setComment] = useState(saved?.comment ?? "");
  const { pending, result, run } = useServerAction(saveReview, { error: "generic" }, (answer) => {
    if (!answer.error) toast.success(t("savedToast"));
  });
  return (
    <form
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        run(projectId, { stars, comment });
      }}
      className="flex flex-col gap-4"
    >
      <fieldset className="-ms-1.5 flex">
        <legend className="sr-only">{t("stars")}</legend>
        {STARS.map((value) => (
          <label key={value} className="grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-(--s-focus)">
            <input type="radio" name="stars" value={value} checked={stars === value} onChange={() => setStars(value)} required className="sr-only" />
            <Star aria-hidden className={cn("size-7 transition-colors duration-150", value <= stars ? "fill-accent text-accent" : "text-(--s-field-strong)")} />
            <span className="sr-only">{tOverview("stars", { count: value })}</span>
          </label>
        ))}
      </fieldset>
      <Field label={t("comment")} htmlFor={id} hint={tCommon("optional")} note={t("commentNote")}>
        <TextArea id={id} name="comment" dir="auto" rows={3} value={comment} maxLength={REVIEW_COMMENT_MAX} onChange={(event) => setComment(event.target.value)} />
      </Field>
      <ActionErrorNote client result={result} />
      <Button type="submit" variant="solid" disabled={pending || stars === 0} aria-busy={pending} className="self-start">
        {t(saved ? "change" : "submit")}
      </Button>
    </form>
  );
}

/** The freelancer's one answer, public under the review. */
export function ReplyForm({ reviewId, reply }: { reviewId: string; reply: string | null }) {
  const t = useTranslations("deals.review");
  const id = useId();
  const [text, setText] = useState(reply ?? "");
  const { pending, result, run } = useServerAction(replyReview, { error: "generic" }, (answer) => {
    if (!answer.error) toast.success(t("replyToast"));
  });
  return (
    <form
      method="post"
      onSubmit={(event) => {
        event.preventDefault();
        run(reviewId, text);
      }}
      className="flex flex-col gap-3 border-t border-(--s-line-soft) pt-4"
    >
      <Field label={t("reply")} htmlFor={id} note={t("replyNote")}>
        <TextArea id={id} name="reply" dir="auto" rows={3} value={text} maxLength={REVIEW_COMMENT_MAX} onChange={(event) => setText(event.target.value)} />
      </Field>
      <ActionErrorNote client result={result} />
      <Button type="submit" variant="outline" disabled={pending || text.trim().length < REVIEW_REPLY_MIN || text.trim() === reply} aria-busy={pending} className="self-start">
        {t(reply ? "replyChange" : "replySubmit")}
      </Button>
    </form>
  );
}

/** Asks our team to look at a review that isn't fair or true. */
export function ReportReview({ reviewId }: { reviewId: string }) {
  const t = useTranslations("deals.review");
  const tCommon = useTranslations("common");
  const tChat = useTranslations("chat");
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { pending, result, run } = useServerAction(reportReview, { error: "generic" }, (answer) => {
    if (answer.error) return;
    setOpen(false);
    toast.success(tChat("reportedToast"));
  });
  return (
    <>
      <Button variant="mini" size="sm" className="self-start" onClick={() => setOpen(true)}>
        {t("report")}
      </Button>
      <Dialog open={open} onOpenChange={(next) => !pending && setOpen(next)}>
        <DialogContent closeLabel={tCommon("close")} className="flex flex-col gap-4 sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="text-(length:--s-fs-head) font-bold text-(--s-ink)">{t("reportTitle")}</DialogTitle>
            <DialogDescription className="text-[13px] leading-[1.7]">{t("reportBody")}</DialogDescription>
          </DialogHeader>
          <Field label={t("reportReason")} htmlFor={id}>
            <TextArea id={id} value={reason} maxLength={CHAT_REPORT_MAX} onChange={(event) => setReason(event.target.value)} />
          </Field>
          <ActionErrorNote client result={result} />
          <DialogFooter>
            <Button variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              {tCommon("cancel")}
            </Button>
            <Button variant="danger" disabled={pending || reason.trim().length < CHAT_REPORT_MIN} aria-busy={pending} onClick={() => run(reviewId, reason)}>
              {tChat("reportSubmit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
