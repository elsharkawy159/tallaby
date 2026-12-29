"use client";

import { useTranslations } from "next-intl";
import { FREELANCER_NAME_MIN, TALENT_CLIENT_NAME_MAX, talentClientSchema, type TalentClientInput } from "@workspace/lib/freelancers";
import { ActionErrorNote } from "@/components/action-error.client";
import { Button, Field, invalidProps, TextInput } from "@/components/ui";
import type { ActionResult } from "@/lib/own-action.types";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

/** The one thing we ask a client for, at the start and in Settings. */
export function ClientNameForm({
  name = "",
  action,
  submit,
  variant = "amber",
  onSaved,
}: {
  name?: string;
  action: (input: TalentClientInput) => Promise<ActionResult>;
  submit: string;
  variant?: "amber" | "outline";
  onSaved?: () => void;
}) {
  const t = useTranslations("fields");
  const tInvalid = useTranslations("invalid");
  const { id, isWrong, accepts, onInput } = useFields();
  const { pending, result, run } = useServerAction(action, { error: "generic" }, (answer) => {
    if (!answer.error) onSaved?.();
  });
  const error = isWrong("displayName") && tInvalid("displayName", { min: FREELANCER_NAME_MIN, max: TALENT_CLIENT_NAME_MAX });
  return (
    <form
      method="post"
      noValidate
      onSubmit={onSubmitFields((field, form) => {
        const input = { displayName: field("displayName") };
        if (accepts(talentClientSchema, input, form)) run(input);
      })}
      onInput={onInput}
      className="flex flex-col gap-4"
    >
      <Field label={t("name")} htmlFor={id("displayName")} note={t("clientNameNote")} error={error}>
        <TextInput id={id("displayName")} name="displayName" autoComplete="name" defaultValue={name} maxLength={TALENT_CLIENT_NAME_MAX} {...invalidProps(id("displayName"), error)} />
      </Field>
      <ActionErrorNote client result={result} />
      <Button type="submit" variant={variant} size={variant === "amber" ? "wide" : undefined} disabled={pending} aria-busy={pending} className={variant === "outline" ? "self-start" : undefined}>
        {submit}
      </Button>
    </form>
  );
}
