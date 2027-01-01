"use client";

import { Link2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { addSite } from "@/actions/setup";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button, Field, SectionCard, TextInput } from "@/components/ui";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function LinkForm({ typed }: { typed: string }) {
  const t = useTranslations("setup.link");
  const { pending, result, run } = useServerAction(addSite, { ok: false, error: "generic" });
  return (
    <SectionCard icon={Link2} title={t("title")} description={t("body")} className="mx-auto w-full max-w-[560px]">
      <form onSubmit={onSubmitFields((field) => run(field("site"), field("own") === "on"))} className="flex flex-col gap-4">
        <Field label={t("title")} htmlFor="site">
          <TextInput id="site" name="site" defaultValue={typed} inputMode="url" autoCapitalize="none" spellCheck={false} dir="ltr" required maxLength={300} placeholder="example.com" />
        </Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[13.5px] text-(--s-text)">
          <input type="checkbox" name="own" required className="size-5 shrink-0 accent-(--s-primary)" />
          {t("own")}
        </label>
        <SetupErrorNote error={result?.error} />
        <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
          {t("submit")}
        </Button>
      </form>
    </SectionCard>
  );
}
