"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@workspace/ui/components/button";
import { Label } from "@workspace/ui/components/label";
import { Textarea } from "@workspace/ui/components/textarea";
import { THEME_REVIEW_REPLY_MAX, type ThemeReviewStatus } from "@workspace/lib/theme-reviews";
import { decideThemeReviewAction } from "./theme-reviews.server";

/** Publish or hide one review, with an optional public answer from Tallaby. */
export function ThemeReviewForm({ reviewId, status, reply, writtenAt }: { reviewId: string; status: ThemeReviewStatus; reply: string | null; writtenAt: string }) {
  const router = useRouter();
  const id = useId();
  const [text, setText] = useState(reply ?? "");
  const [pending, startTransition] = useTransition();
  const replyChanged = text.trim() !== (reply ?? "");

  const decide = (next: "published" | "hidden") =>
    startTransition(async () => {
      const result = await decideThemeReviewAction({ reviewId, status: next, reply: text.trim() || null, writtenAt });
      if (result.success) toast.success(result.message);
      else toast.error(result.error);
      router.refresh();
    });

  return (
    <div className="flex w-full flex-col gap-2">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        Tallaby&apos;s answer (optional, public)
      </Label>
      <Textarea id={id} rows={2} dir="auto" maxLength={THEME_REVIEW_REPLY_MAX} value={text} onChange={(event) => setText(event.target.value)} />
      <div className="flex gap-2">
        <Button size="sm" className="flex-1" disabled={pending || (status === "published" && !replyChanged)} onClick={() => decide("published")}>
          {status === "published" ? "Save answer" : "Publish"}
        </Button>
        {status !== "hidden" && (
          <Button size="sm" variant="outline" className="flex-1" disabled={pending} onClick={() => decide("hidden")}>
            Hide
          </Button>
        )}
      </div>
    </div>
  );
}
