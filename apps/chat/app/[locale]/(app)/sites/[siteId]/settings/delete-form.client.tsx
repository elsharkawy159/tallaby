"use client";

import { useTranslations } from "next-intl";
import { deleteForGood } from "@/actions/site";
import { SetupErrorNote } from "@/components/setup/setup-error.client";
import { Button, Field, TextInput } from "@/components/ui";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

export function DeleteForm({ siteId, host }: { siteId: string; host: string }) {
  const t = useTranslations("manage.settings");
  const { pending, result, run } = useServerAction(deleteForGood, { ok: false, error: "generic" });
  return (
    <form onSubmit={onSubmitFields((field, _form, button) => run(siteId, button === "account" ? "account" : "site", field("typed")))} className="flex flex-col gap-4">
      <Field label={t("type", { host })} htmlFor="typed">
        <TextInput id="typed" name="typed" dir="ltr" autoComplete="off" autoCapitalize="none" required />
      </Field>
      {result && <SetupErrorNote error={result.error} />}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="site" variant="danger" disabled={pending}>
          {t("deleteSite")}
        </Button>
        <Button type="submit" name="account" variant="outline" disabled={pending}>
          {t("deleteAccount")}
        </Button>
      </div>
      <p className="text-[12.5px] text-(--s-muted)">{t("accountNote")}</p>
    </form>
  );
}
