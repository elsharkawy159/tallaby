"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";

/**
 * Runs a server action and keeps its answer on the page. Unlike `<form action>`
 * it leaves what was typed in place. `failed` is the answer when the server
 * can't be reached; a redirect from the action passes through. `onAnswer` runs
 * once per call, for a toast.
 */
export function useServerAction<Args extends unknown[], Result>(action: (...args: Args) => Promise<Result>, failed: Result, onAnswer?: (result: Result, ...args: Args) => void) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result | null>(null);
  const run = (...args: Args) =>
    start(async () => {
      let answer: Result;
      try {
        answer = await action(...args);
      } catch (error) {
        unstable_rethrow(error);
        answer = failed;
      }
      setResult(answer);
      onAnswer?.(answer, ...args);
    });
  return { pending, result, run, reset: () => setResult(null) };
}

/** A form's submit handler with its text fields. */
export const onSubmitFields = (submit: (field: (name: string) => string, form: HTMLFormElement, /** The name of the button that was pressed. */ button: string | null) => void) => (event: React.FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const { submitter } = event.nativeEvent as SubmitEvent;
  submit((name) => String(data.get(name) ?? ""), event.currentTarget, submitter?.getAttribute("name") ?? null);
};
