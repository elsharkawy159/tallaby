"use client";

import { useEffect, useState } from "react";
import { COPY, ERRORS } from "../_lib/sales.copy";
import { previewDaysAction, type DaysChange } from "../sales.server";

/** Says what other working days do to the person's credits, as soon as a day is chosen. */
export function CreditChange({ memberId, revision, change }: { memberId: string; revision: string; change: DaysChange }) {
  const asked = JSON.stringify({ memberId, revision, ...change });
  const [seen, setSeen] = useState<{ asked: string; text: string } | null>(null);

  useEffect(() => {
    let current = true;
    // A day typed by hand passes through several others first.
    const timer = setTimeout(async () => {
      const answer = await previewDaysAction(JSON.parse(asked)).catch(() => ({ ok: false as const, error: "failed" as const }));
      if (current) setSeen({ asked, text: answer.ok ? COPY.credits.change(answer) : ERRORS[answer.error] });
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [asked]);

  return (
    <p role="status" className="text-sm font-medium text-accent-ink">
      {seen?.asked === asked ? seen.text : COPY.credits.checking}
    </p>
  );
}
