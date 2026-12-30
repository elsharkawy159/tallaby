"use client";

import { useState, useTransition } from "react";
import { Copy, Mail, NotebookPen, Phone, Trash2, UserRound, UsersRound, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { END_STAGES, say } from "@workspace/lib/careers";
import type { StageInfo } from "@workspace/lib/careers/server";
import { addNote, assignRecruiter, eraseCandidate, moveApplications, setReviewers, tagApplications } from "@/actions/applications";
import { useTeamToast } from "@/components/team/team-error.client";
import { Button, Field, IconButton, SectionCard, SelectInput, StatusBadge, TextArea, TextInput } from "@/components/ui";
import { Confirm } from "@/components/ui/confirm.client";
import { CheckList } from "@/components/ui/inputs.client";
import { useRouter } from "@/i18n/navigation";
import type { TeamResult } from "@/lib/team-action.server";
import type { Person } from "@/lib/team/people.server";
import { onSubmitFields } from "@/lib/use-server-action.client";

/** Runs one change, says how it went and shows the page as it is now. */
function useChange() {
  const router = useRouter();
  const answer = useTeamToast();
  const [pending, start] = useTransition();
  const run = (work: () => Promise<TeamResult>, done: string, after?: () => void) =>
    start(async () => {
      const result = await work().catch(() => ({ ok: false, error: "generic" }) as const);
      if (!answer(result, done)) return;
      after?.();
      router.refresh();
    });
  return { pending, run };
}

export function Contact({ email, phone, mailto, whatsapp }: { email: string; phone: string; mailto: string | null; whatsapp: string | null }) {
  const t = useTranslations("team.application");
  const copy = (text: string) => navigator.clipboard.writeText(text).then(() => toast.success(t("copied")), () => toast.error(text));
  return (
    <SectionCard icon={Mail} title={t("contact")}>
      <div className="flex flex-col gap-1">
        {[
          { icon: Mail, text: email, label: t("copyEmail") },
          { icon: Phone, text: phone, label: t("copyPhone") },
        ]
          .filter(({ text }) => text)
          .map(({ icon: Icon, text, label }) => (
            <div key={label} className="flex items-center gap-2 text-[13px]">
              <Icon aria-hidden className="size-4 shrink-0 text-(--s-subtle)" />
              <bdi dir="ltr" className="min-w-0 flex-1 [overflow-wrap:anywhere] rtl:text-right">
                {text}
              </bdi>
              <IconButton aria-label={label} title={label} onClick={() => copy(text)}>
                <Copy aria-hidden />
              </IconButton>
            </div>
          ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {mailto && (
          <Button asChild variant="outline">
            <a href={mailto}>
              <Mail aria-hidden />
              {t("email")}
            </a>
          </Button>
        )}
        {whatsapp && (
          <Button asChild variant="outline">
            <a href={whatsapp} target="_blank" rel="noreferrer">
              <WhatsAppIcon aria-hidden />
              {t("whatsapp")}
            </a>
          </Button>
        )}
      </div>
      <p className="text-xs text-(--s-subtle)">{t("contactNote")}</p>
    </SectionCard>
  );
}

type ResponsibleProps = { id: string; stage: StageInfo; stages: StageInfo[]; since: string; recruiter: Person | null; people: Person[]; tags: string[]; known: string[] };

export function Responsible({ id, stage, stages, since, recruiter, people, tags, known }: ResponsibleProps) {
  const t = useTranslations("team.application");
  const locale = useLocale();
  const { pending, run } = useChange();
  const [to, setTo] = useState(stage.id);
  const target = stages.find((option) => option.id === to)!;
  const move = () => run(() => moveApplications([id], to), t("moved"));
  // Someone who left the team is still named until another takes over.
  const options = recruiter && !people.some((person) => person.id === recruiter.id) ? [recruiter, ...people] : people;
  return (
    <SectionCard icon={UserRound} title={t("where")}>
      <Field label={t("stage")} htmlFor="stage" note={t("since", { date: since })}>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <SelectInput id="stage" value={to} onChange={(event) => setTo(event.target.value)}>
              {stages.map((option) => (
                <option key={option.id} value={option.id}>
                  {say(option.name, locale)}
                </option>
              ))}
            </SelectInput>
          </div>
          {to !== stage.id &&
            (END_STAGES.includes(target.kind) ? (
              <Confirm trigger={<Button variant="solid" className="h-(--s-h-field)">{t("move")}</Button>} title={t("moveAsk", { stage: say(target.name, locale) })} body={t("moveBody")} action={t("move")} danger={false} pending={pending} onConfirm={move} />
            ) : (
              <Button variant="solid" disabled={pending} onClick={move} className="h-(--s-h-field)">
                {t("move")}
              </Button>
            ))}
        </div>
      </Field>
      <Field label={t("recruiter")} htmlFor="recruiter">
        <SelectInput id="recruiter" value={recruiter?.id ?? ""} disabled={pending} onChange={(event) => run(() => assignRecruiter([id], event.target.value || null), t("assigned"))}>
          <option value="">{t("noRecruiter")}</option>
          {options.map((person) => (
            <option key={person.id} value={person.id}>
              {person.label}
            </option>
          ))}
        </SelectInput>
      </Field>
      <div className="flex flex-col gap-2">
        <h3 className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("tags")}</h3>
        {tags.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <li key={tag} className="inline-flex items-center rounded-full bg-(--s-fill) ps-3 text-[13px]">
                <bdi>{tag}</bdi>
                <IconButton aria-label={t("removeTag", { tag })} disabled={pending} onClick={() => run(() => tagApplications([id], tag, false), t("saved"))}>
                  <X aria-hidden />
                </IconButton>
              </li>
            ))}
          </ul>
        )}
        <form
          onSubmit={onSubmitFields((field, form) => run(() => tagApplications([id], field("tag"), true), t("saved"), () => form.reset()))}
          className="flex gap-2"
        >
          <TextInput name="tag" list="known-tags" required maxLength={40} aria-label={t("newTag")} placeholder={t("newTag")} />
          <datalist id="known-tags">
            {known.map((tag) => (
              <option key={tag} value={tag} />
            ))}
          </datalist>
          <Button type="submit" variant="outline" disabled={pending} className="h-(--s-h-field)">
            {t("add")}
          </Button>
        </form>
      </div>
    </SectionCard>
  );
}

export function Reviewers({ id, chosen, people }: { id: string; chosen: { userId: string; name: string; sent: boolean }[]; people: Person[] }) {
  const t = useTranslations("team.application");
  const { pending, run } = useChange();
  const before = chosen.map(({ userId }) => userId);
  const [picked, setPicked] = useState(before);
  const changed = picked.length !== before.length || picked.some((userId) => !before.includes(userId));
  return (
    <SectionCard icon={UsersRound} title={t("reviewers")} description={t("reviewersNote")}>
      {chosen.length > 0 && (
        <ul className="flex flex-col gap-2 text-[13px]">
          {chosen.map(({ userId, name, sent }) => (
            <li key={userId} className="flex items-center justify-between gap-2">
              <bdi>{name}</bdi>
              <StatusBadge tone={sent ? "success" : "warning"}>{t(sent ? "sent" : "waiting")}</StatusBadge>
            </li>
          ))}
        </ul>
      )}
      <CheckList label={t("askReview")} options={people} value={picked} onChange={setPicked} />
      {changed && (
        <Button variant="solid" disabled={pending} onClick={() => run(() => setReviewers(id, picked), t("saved"))}>
          {t("saveReviewers")}
        </Button>
      )}
    </SectionCard>
  );
}

export function Notes({ id, notes }: { id: string; notes: { id: string; author: string; body: string; date: string }[] }) {
  const t = useTranslations("team.application");
  const { pending, run } = useChange();
  return (
    <SectionCard icon={NotebookPen} title={t("notes")} description={t("notesNote")}>
      <form onSubmit={onSubmitFields((field, form) => run(() => addNote(id, field("note")), t("noteAdded"), () => form.reset()))} className="flex flex-col items-start gap-2">
        <TextArea name="note" dir="auto" required maxLength={4000} aria-label={t("newNote")} placeholder={t("newNote")} className="min-h-20" />
        <Button type="submit" variant="solid" size="sm" disabled={pending}>
          {t("addNote")}
        </Button>
      </form>
      {notes.map((note) => (
        <article key={note.id} className="border-t border-(--s-line-soft) pt-3 text-[13px]">
          <p className="text-(--s-subtle)">
            <bdi className="font-semibold text-(--s-text)">{note.author}</bdi> · {note.date}
          </p>
          <p dir="auto" className="mt-1 leading-[1.8] [overflow-wrap:anywhere] whitespace-pre-wrap">
            {note.body}
          </p>
        </article>
      ))}
    </SectionCard>
  );
}

export function EraseCandidate({ candidateId, name }: { candidateId: string; name: string }) {
  const t = useTranslations("team.application");
  const answer = useTeamToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Confirm
      trigger={
        <Button variant="mini">
          <Trash2 aria-hidden />
          {t("erase")}
        </Button>
      }
      title={t("eraseAsk", { name })}
      body={t("eraseBody")}
      action={t("erase")}
      pending={pending}
      onConfirm={(close) =>
        start(async () => {
          const result = await eraseCandidate(candidateId).catch(() => ({ ok: false, error: "generic" }) as const);
          close();
          if (answer(result, t("erased"))) router.replace("/team/applications");
        })
      }
    />
  );
}
