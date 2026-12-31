"use client";

import * as React from "react";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { answerOr } from "@/lib/answer-or.lib";
import { stopInviteEmails } from "./stop.server";

type Copy = { title: string; body: string; button: string; doneTitle: string; doneBody: string; errors: { invalid: React.ReactNode; busy: string; failed: string } };

/** The one button of the page, then what became of it. The token is read from the address only when it is pressed, so the page is the same static HTML for every link. */
export function StopInvites({ copy }: { copy: Copy }) {
  const [answer, setAnswer] = React.useState<Awaited<ReturnType<typeof stopInviteEmails>> | null>(null);
  const [pending, startTransition] = React.useTransition();
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  const done = answer === "done";

  // The button is gone by then: keyboard and screen-reader users continue at the answer.
  React.useEffect(() => {
    if (done) titleRef.current?.focus();
  }, [done]);

  const stop = () =>
    startTransition(async () => {
      const token = /\/stop\/([\w-]+)/.exec(window.location.pathname)?.[1] ?? "";
      setAnswer(await answerOr(stopInviteEmails(token), "failed"));
    });

  return (
    <>
      <h1 ref={titleRef} tabIndex={-1} className="text-2xl leading-[1.35] font-bold text-balance text-ink-900 outline-none sm:text-[28px]">
        {done ? copy.doneTitle : copy.title}
      </h1>
      <p className="mt-3 max-w-[360px] text-[15px] leading-[1.7] text-pretty text-ink-500">{done ? copy.doneBody : copy.body}</p>
      {!done && (
        <CtaButton className="mt-7" onClick={stop} disabled={pending}>
          {copy.button}
        </CtaButton>
      )}
      <p role="alert" className="mt-4 text-sm leading-[1.7] text-pretty text-ink-900 empty:hidden">
        {answer && !done && !pending ? copy.errors[answer] : null}
      </p>
    </>
  );
}
