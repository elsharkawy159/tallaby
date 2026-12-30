"use client";

import { Button } from "@workspace/ui/components/button";
import { firstError } from "../_lib/sales-form.lib";
import { COPY, FIELD_LABELS } from "../_lib/sales.copy";
import { focusFirstError, useSalesForm } from "./form-context.client";
import type { Problem } from "./use-form.client";

/** Why the form isn't saved, beside its button: the fields that are still wrong, or the server's answer. */
export function SaveError({ problem, newer, onReload }: { problem: Problem | null; newer: boolean; onReload: () => void }) {
  const { errors } = useSalesForm();
  const first = firstError(errors);
  if (!first && !problem && !newer) return null;
  const stale = newer || problem?.stale;
  return (
    <div role="alert" className="mt-1 space-y-1.5 text-destructive-foreground">
      {first && (
        <p>
          {COPY.fixErrors(Object.keys(errors).length)}{" "}
          <Button type="button" variant="link" className="h-auto p-0 text-start text-[length:inherit] whitespace-normal text-destructive-foreground underline" onClick={() => focusFirstError(errors)}>
            {FIELD_LABELS[first]}
          </Button>
        </p>
      )}
      {newer ? <p>{COPY.newer}</p> : problem && <p>{problem.text}</p>}
      {stale && (
        <Button type="button" size="sm" variant="outline" onClick={onReload}>
          {COPY.reload}
        </Button>
      )}
    </div>
  );
}
