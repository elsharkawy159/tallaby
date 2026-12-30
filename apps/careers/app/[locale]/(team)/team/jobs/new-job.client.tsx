"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog";
import { createJob } from "@/actions/jobs";
import { TeamError } from "@/components/team/team-error.client";
import { Button, Field, TextInput } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import type { TeamResult } from "@/lib/team-action.server";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

/** Asks for the name only; the rest is written in the editor. */
export function NewJob({ open: startsOpen }: { open: boolean }) {
  const t = useTranslations("team.jobs");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(startsOpen);
  const { pending, result, run } = useServerAction(createJob, { ok: false, error: "generic" } as TeamResult<{ id: string }>, (answer) => {
    if (answer.ok) router.push(`/team/jobs/${answer.id}`);
  });
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden />
          {t("new")}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon("close")} className="rounded-(--s-r-dialog) border-(--s-line) bg-(--s-surface)">
        <DialogHeader>
          <DialogTitle className="text-(--s-ink)">{t("new")}</DialogTitle>
          <DialogDescription>{t("newBody")}</DialogDescription>
        </DialogHeader>
        <form method="post" onSubmit={onSubmitFields((field) => run({ ar: field("ar"), en: field("en") }))} className="flex flex-col gap-4">
          <Field label={t("nameAr")} htmlFor="new-ar">
            <TextInput id="new-ar" name="ar" dir="rtl" maxLength={120} />
          </Field>
          <Field label={t("nameEn")} htmlFor="new-en" note={t("nameNote")}>
            <TextInput id="new-en" name="en" dir="ltr" maxLength={120} />
          </Field>
          <TeamError result={result} />
          <Button type="submit" disabled={pending || result?.ok}>
            {t("create")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
