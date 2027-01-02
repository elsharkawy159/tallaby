"use client";

import { useState } from "react";
import { Building2, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { CAREERS_ROLES, say, type CareersRole } from "@workspace/lib/careers";
import type { Department, Member } from "@workspace/lib/careers/server";
import { archiveDepartment, removeMember, saveDepartment, saveMember } from "@/actions/team";
import { TeamError, useTeamToast } from "@/components/team/team-error.client";
import { Button, Field, FieldRow, IconButton, SectionCard, SelectInput, TextInput } from "@/components/ui";
import { Confirm } from "@/components/ui/confirm.client";
import { useRouter } from "@/i18n/navigation";
import type { TeamResult } from "@/lib/team-action.server";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";

const FAILED: TeamResult = { ok: false, error: "generic" };

/** One list with a form above it: `editing` is what the form holds, or null when it is closed. */
function useList<T>() {
  const router = useRouter();
  const answer = useTeamToast();
  const [editing, setEditing] = useState<T | null>(null);
  const done = (text: string) => (result: TeamResult) => {
    if (!result.ok) return;
    answer(result, text);
    setEditing(null);
    router.refresh();
  };
  return { editing, setEditing, done, answer, router };
}

export function Team({ members, me }: { members: Member[]; me: string }) {
  const t = useTranslations("team.settings");
  const tRoles = useTranslations("team.roles");
  const { editing, setEditing, done, answer, router } = useList<Partial<Member>>();
  const save = useServerAction(saveMember, FAILED, done(t("memberSaved")));
  const remove = useServerAction(removeMember, FAILED, (result) => {
    if (answer(result, t("memberRemoved"))) router.refresh();
  });
  return (
    <SectionCard
      icon={UsersRound}
      title={t("team")}
      description={t("teamNote")}
      action={
        !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing({})}>
            <Plus aria-hidden />
            {t("addMember")}
          </Button>
        )
      }
    >
      {editing && (
        <form
          key={editing.userId ?? "new"}
          method="post"
          onSubmit={onSubmitFields((field, form) => save.run({ email: field("email"), name: field("name"), roles: new FormData(form).getAll("roles").map(String) }))}
          className="flex flex-col gap-4 rounded-(--s-r-field) bg-(--s-tint) p-4"
        >
          <FieldRow>
            <Field label={t("name")} htmlFor="member-name">
              <TextInput id="member-name" name="name" required maxLength={100} defaultValue={editing.name} />
            </Field>
            <Field label={t("email")} htmlFor="member-email" note={editing.userId ? undefined : t("emailNote")}>
              <TextInput id="member-email" name="email" type="email" dir="ltr" required readOnly={Boolean(editing.userId)} defaultValue={editing.email ?? ""} className="rtl:text-right" />
            </Field>
          </FieldRow>
          <fieldset>
            <legend className="mb-1 text-(length:--s-fs-md) font-bold text-(--s-text)">{t("roles")}</legend>
            {CAREERS_ROLES.map((role) => (
              <label key={role} className="flex min-h-11 cursor-pointer items-start gap-2.5 py-1.5 text-[13px]">
                <input type="checkbox" name="roles" value={role} defaultChecked={editing.roles?.includes(role)} className="mt-0.5 size-[17px] shrink-0 accent-(--s-primary)" />
                <span>
                  <b className="block text-(--s-ink)">{tRoles(`${role}.name`)}</b>
                  <span className="text-(--s-subtle)">{tRoles(`${role}.can`)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <TeamError result={save.result} />
          <div className="flex gap-2">
            <Button type="submit" variant="solid" disabled={save.pending}>
              {t("save")}
            </Button>
            <Button variant="outline" onClick={() => { save.reset(); setEditing(null); }}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      )}
      <ul className="flex flex-col">
        {members.map((member) => (
          <li key={member.userId} className="flex items-center gap-2 border-b border-(--s-line-soft) py-2.5 last:border-b-0">
            <span className="min-w-0 flex-1">
              <b className="block text-sm text-(--s-ink)">
                <bdi>{member.name}</bdi>
              </b>
              <span className="block text-xs [overflow-wrap:anywhere] text-(--s-subtle)">
                <bdi dir="ltr">{member.email}</bdi> · {member.roles.map((role: CareersRole) => tRoles(`${role}.name`)).join(t("comma"))}
              </span>
            </span>
            <IconButton aria-label={t("edit", { name: member.name })} onClick={() => { save.reset(); setEditing(member); }}>
              <Pencil aria-hidden />
            </IconButton>
            {member.userId !== me && !member.always && (
              <Confirm
                trigger={
                  <IconButton aria-label={t("remove", { name: member.name })}>
                    <Trash2 aria-hidden />
                  </IconButton>
                }
                title={t("removeAsk", { name: member.name })}
                body={t("removeBody")}
                action={t("removeAction")}
                pending={remove.pending}
                onConfirm={(close) => {
                  remove.run(member.userId);
                  close();
                }}
              />
            )}
          </li>
        ))}
        {members.length === 0 && <li className="text-[13px] text-(--s-subtle)">{t("noMembers")}</li>}
      </ul>
    </SectionCard>
  );
}

export function Departments({ departments }: { departments: Department[] }) {
  const t = useTranslations("team.settings");
  const locale = useLocale();
  const { editing, setEditing, done, answer, router } = useList<Partial<Department>>();
  const save = useServerAction(saveDepartment, FAILED, done(t("departmentSaved")));
  const archive = useServerAction(archiveDepartment, FAILED, (result) => {
    if (answer(result, t("departmentRemoved"))) router.refresh();
  });
  const parents = departments.filter(({ parentId }) => parentId === null);
  const ordered = parents.flatMap((parent) => [parent, ...departments.filter(({ parentId }) => parentId === parent.id)]);
  return (
    <SectionCard
      icon={Building2}
      title={t("departments")}
      description={t("departmentsNote")}
      action={
        !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing({})}>
            <Plus aria-hidden />
            {t("addDepartment")}
          </Button>
        )
      }
    >
      {editing && (
        <form
          key={editing.id ?? "new"}
          method="post"
          onSubmit={onSubmitFields((field) => save.run({ id: editing.id ?? null, parentId: field("parent") || null, name: { ar: field("ar"), en: field("en") } }))}
          className="flex flex-col gap-4 rounded-(--s-r-field) bg-(--s-tint) p-4"
        >
          <FieldRow>
            <Field label={t("nameAr")} htmlFor="department-ar">
              <TextInput id="department-ar" name="ar" dir="rtl" required maxLength={80} defaultValue={editing.name?.ar} />
            </Field>
            <Field label={t("nameEn")} htmlFor="department-en">
              <TextInput id="department-en" name="en" dir="ltr" required maxLength={80} defaultValue={editing.name?.en} />
            </Field>
          </FieldRow>
          <Field label={t("inside")} htmlFor="department-parent">
            <SelectInput id="department-parent" name="parent" defaultValue={editing.parentId ?? ""}>
              <option value="">{t("top")}</option>
              {parents
                .filter(({ id }) => id !== editing.id)
                .map((parent) => (
                  <option key={parent.id} value={parent.id}>
                    {say(parent.name, locale)}
                  </option>
                ))}
            </SelectInput>
          </Field>
          <TeamError result={save.result} />
          <div className="flex gap-2">
            <Button type="submit" variant="solid" disabled={save.pending}>
              {t("save")}
            </Button>
            <Button variant="outline" onClick={() => { save.reset(); setEditing(null); }}>
              {t("cancel")}
            </Button>
          </div>
        </form>
      )}
      <ul className="flex flex-col">
        {ordered.map((department) => {
          const name = say(department.name, locale);
          return (
            <li key={department.id} className="flex items-center gap-2 border-b border-(--s-line-soft) py-1.5 last:border-b-0">
              <span className={department.parentId ? "min-w-0 flex-1 ps-6 text-[13px]" : "min-w-0 flex-1 text-sm font-bold text-(--s-ink)"}>
                <bdi>{name}</bdi> <small className="font-normal text-(--s-subtle)">{t("jobs", { count: department.jobs })}</small>
              </span>
              <IconButton aria-label={t("edit", { name })} onClick={() => { save.reset(); setEditing(department); }}>
                <Pencil aria-hidden />
              </IconButton>
              <Confirm
                trigger={
                  <IconButton aria-label={t("remove", { name })}>
                    <Trash2 aria-hidden />
                  </IconButton>
                }
                title={t("removeDepartmentAsk", { name })}
                body={t("removeDepartmentBody")}
                action={t("removeAction")}
                pending={archive.pending}
                onConfirm={(close) => {
                  archive.run(department.id);
                  close();
                }}
              />
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
