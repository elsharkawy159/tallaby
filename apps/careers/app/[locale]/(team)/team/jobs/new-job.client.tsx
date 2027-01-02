"use client";

import { useState } from "react";
import { Loader2, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { say } from "@workspace/lib/careers";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog";
import { createJob, createJobFrom } from "@/actions/jobs";
import { TeamError, useTeamToast } from "@/components/team/team-error.client";
import { Button, Field, TextInput } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import type { TemplateGroup } from "@/lib/team/job-templates";
import type { TeamResult } from "@/lib/team-action.server";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

const FAILED = { ok: false, error: "generic" } as TeamResult<{ id: string }>;

/** A ready-made job opens in the editor filled in; a blank one asks for its name first. */
export function NewJob({ open: startsOpen, groups }: { open: boolean; groups: TemplateGroup[] }) {
  const t = useTranslations("team.jobs");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const answer = useTeamToast();
  const [open, setOpen] = useState(startsOpen);
  const [blank, setBlank] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const openJob = (made: TeamResult<{ id: string }>) => {
    if (made.ok) router.push(`/team/jobs/${made.id}`);
  };
  const named = useServerAction(createJob, FAILED, openJob);
  const ready = useServerAction(createJobFrom, FAILED, (made) => {
    if (!made.ok) answer(made);
    openJob(made);
  });
  // Stays busy until the editor opens, so a second press makes no second job.
  const busy = ready.pending || ready.result?.ok;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setBlank(false);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden />
          {t("new")}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon("close")} className="rounded-(--s-r-dialog) border-(--s-line) bg-(--s-surface) sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-(--s-ink)">{blank ? t("blank") : t("new")}</DialogTitle>
          <DialogDescription>{blank ? t("blankBody") : t("newBody")}</DialogDescription>
        </DialogHeader>
        {blank ? (
          <form method="post" onSubmit={onSubmitFields((field) => named.run({ ar: field("ar"), en: field("en") }))} className="flex flex-col gap-4">
            <Field label={t("nameAr")} htmlFor="new-ar">
              <TextInput id="new-ar" name="ar" dir="rtl" maxLength={120} />
            </Field>
            <Field label={t("nameEn")} htmlFor="new-en" note={t("nameNote")}>
              <TextInput id="new-en" name="en" dir="ltr" maxLength={120} />
            </Field>
            <TeamError result={named.result} />
            <div className="flex gap-2">
              <Button type="submit" disabled={named.pending || named.result?.ok} className="flex-1">
                {t("create")}
              </Button>
              <Button variant="outline" disabled={named.pending || named.result?.ok} onClick={() => setBlank(false)}>
                {t("back")}
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-col gap-4">
            <Button variant="outline" disabled={busy} onClick={() => setBlank(true)} className="self-start">
              <Plus aria-hidden />
              {t("blank")}
            </Button>
            {groups.map(({ key, templates }) => (
              <section key={key} aria-labelledby={`group-${key}`} className="flex flex-col gap-2">
                <h3 id={`group-${key}`} className="text-[13px] font-semibold text-(--s-muted)">
                  {t(`groups.${key}`)}
                </h3>
                <ul className="grid grid-cols-2 gap-2 max-[600px]:grid-cols-1">
                  {templates.map(({ key: template, title }) => (
                    <li key={template}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setPicked(template);
                          ready.run(template);
                        }}
                        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-(--s-r-field) border border-(--s-field) px-3.5 py-2 text-start text-sm font-semibold text-(--s-ink) transition-colors hover:bg-(--s-hover) disabled:cursor-default disabled:opacity-60"
                      >
                        <bdi>{say(title, locale)}</bdi>
                        {busy && picked === template && <Loader2 aria-hidden className="size-4 shrink-0 animate-spin" />}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
