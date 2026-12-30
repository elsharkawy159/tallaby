"use client";

import { useState, useTransition } from "react";
import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@workspace/ui/lib/utils";
import { MAX_RATING, reviewScore, unratedCriteria, type Ratings } from "@workspace/lib/careers";
import type { OwnReview } from "@workspace/lib/careers/server";
import { saveReview } from "@/actions/applications";
import { TeamError, useTeamToast } from "@/components/team/team-error.client";
import { Button, Note, SectionCard, TextArea, TextInput } from "@/components/ui";
import { Confirm } from "@/components/ui/confirm.client";
import { useRouter } from "@/i18n/navigation";
import type { TeamResult } from "@/lib/team-action.server";

/** What someone thinks, on the job's own scorecard. A criterion that isn't rated stays open; it never counts as zero. */
export function ReviewForm({ id, review }: { id: string; review: OwnReview }) {
  const t = useTranslations("team.review");
  const router = useRouter();
  const answer = useTeamToast();
  const [ratings, setRatings] = useState<Ratings>(review.ratings);
  const [notes, setNotes] = useState(review.notes);
  const [result, setResult] = useState<TeamResult | null>(null);
  const [pending, start] = useTransition();
  if (review.criteria.length === 0) return <Note>{t("noScorecard")}</Note>;

  const open = unratedCriteria(review.criteria, ratings);
  const score = open.length === 0 ? reviewScore(review.criteria, ratings) : null;
  const set = (key: string, over: Partial<Ratings[string]>) => setRatings((before) => ({ ...before, [key]: { ...(before[key] ?? { rating: null, note: "" }), ...over } }));
  const save = (send: boolean, after?: () => void) =>
    start(async () => {
      const next = await saveReview(id, { ratings, notes, send }).catch(() => ({ ok: false, error: "generic" }) as const);
      after?.();
      setResult(next);
      if (next.ok) {
        answer(next, t(send ? "sent" : "saved"));
        router.refresh();
      }
    });

  return (
    <SectionCard icon={Star} title={t("title")} description={t(review.sent ? "sentNote" : "body")}>
      <fieldset disabled={review.sent} className="flex min-w-0 flex-col gap-4">
        {review.criteria.map((criterion) => {
          const rating = ratings[criterion.id]?.rating ?? null;
          return (
            <fieldset key={criterion.id} className="min-w-0 border-b border-(--s-line-soft) pb-4">
              <legend className="mb-1 text-sm font-bold text-(--s-ink)">
                <bdi>{criterion.name}</bdi> <small className="font-normal text-(--s-subtle)">{criterion.weight}%</small>
              </legend>
              {criterion.description && <p className="mb-2 text-[13px] text-(--s-subtle)" dir="auto">{criterion.description}</p>}
              <div className="grid grid-cols-5 gap-1.5">
                {Array.from({ length: MAX_RATING }, (_, index) => index + 1).map((value) => (
                  <label key={value} className={cn("relative flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-[11px] border border-(--s-field) px-1 text-center has-disabled:cursor-default has-focus-visible:ring-2 has-focus-visible:ring-ring", rating === value && "border-(--s-primary) bg-primary-soft text-primary-ink")}>
                    <input type="radio" name={criterion.id} checked={rating === value} onChange={() => set(criterion.id, { rating: value })} className="absolute size-px opacity-0" />
                    <b className="text-sm">{value}</b>
                    <span className="text-[11px] leading-tight max-[600px]:sr-only">{t(`scale.${value as 1}`)}</span>
                  </label>
                ))}
              </div>
              <TextInput aria-label={`${t("why")} · ${criterion.name}`} placeholder={t(criterion.explain ? "whyRequired" : "why")} dir="auto" maxLength={1000} value={ratings[criterion.id]?.note ?? ""} onChange={(event) => set(criterion.id, { note: event.target.value })} className="mt-2" />
            </fieldset>
          );
        })}
        <TextArea aria-label={t("notes")} placeholder={t("notes")} dir="auto" maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-20" />
      </fieldset>
      <p role="status" className="text-[13px] font-semibold text-(--s-muted)">
        {score === null ? t("open", { count: open.length }) : t("score", { score: Math.round(score) })}
      </p>
      <TeamError result={result} />
      {!review.sent && (
        <div className="flex flex-wrap gap-2">
          <Confirm trigger={<Button variant="solid" disabled={open.length > 0 || pending}>{t("send")}</Button>} title={t("sendAsk")} body={t("sendBody")} action={t("send")} danger={false} pending={pending} onConfirm={(close) => save(true, close)} />
          <Button variant="outline" disabled={pending} onClick={() => save(false)}>
            {t("save")}
          </Button>
        </div>
      )}
    </SectionCard>
  );
}
