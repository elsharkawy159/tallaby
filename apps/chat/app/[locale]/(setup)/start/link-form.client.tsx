"use client";

import { Link2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { addSite } from "@/actions/setup";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button, Card, Field, TextInput } from "@/components/ui";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function LinkForm({ typed }: { typed: string }) {
  const t = useTranslations("setup.link");
  const { pending, result, run } = useServerAction(addSite, { ok: false, error: "generic" });
  return (
    <Card className="p-[clamp(18px,4vw,28px)]">
      <form onSubmit={onSubmitFields((field) => run(field("site"), field("own") === "on"))} className="flex flex-col gap-4">
        <Field label={t("label")} htmlFor="site">
          <span className="relative block" dir="ltr">
            <Link2 aria-hidden className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-(--s-faint)" />
            <TextInput id="site" name="site" defaultValue={typed} inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} required maxLength={300} placeholder="example.com" className="h-14 ps-12 text-base" />
          </span>
        </Field>
        <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-(--s-r-field) border-[1.5px] border-(--s-field) px-3.5 py-2.5 text-[13.5px] text-(--s-text) has-checked:border-(--s-primary) has-checked:bg-(--s-hover)">
          <input type="checkbox" name="own" required className="size-5 shrink-0 accent-(--s-primary)" />
          {t("own")}
        </label>
        <SetupErrorNote error={result?.error} />
        <Button type="submit" size="wide" disabled={pending} aria-busy={pending}>
          {t("submit")}
        </Button>
      </form>
    </Card>
  );
}
