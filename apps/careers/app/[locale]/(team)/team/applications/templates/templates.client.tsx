"use client";

import { useState } from "react";
import { Copy, Mail, Pencil, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { MESSAGE_CHANNELS, say, type MessageChannel, type Words } from "@workspace/lib/careers";
import type { TemplateListItem } from "@workspace/lib/careers/server";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { archiveTemplate } from "@/actions/messages";
import { Button, IconButton, PageHeader, SectionCard } from "@/components/ui";
import { Confirm } from "@/components/ui/confirm.client";
import { useChange } from "@/lib/team/use-change.client";
import { TemplateForm, type Editing } from "./template-form.client";

export type Place = { id: string; name: Words };
type Props = { templates: TemplateListItem[]; /** May make templates for every job. */ everywhere: boolean; departments: Place[]; jobs: Place[] };

const ICONS = { email: Mail, whatsapp: WhatsAppIcon } as const;

export function Templates({ templates, everywhere, departments, jobs }: Props) {
  const t = useTranslations("team.templates");
  const locale = useLocale();
  const { pending, run } = useChange();
  const [editing, setEditing] = useState<Editing | null>(null);
  const mayAdd = everywhere || jobs.length > 0;
  const blank = (channel: MessageChannel): Editing => ({ current: null, channel, category: "other", name: "", departmentId: null, jobId: null, subject: { ar: "", en: "" }, body: { ar: "", en: "" } });
  if (editing) return <TemplateForm start={editing} everywhere={everywhere} departments={departments} jobs={jobs} onClose={() => setEditing(null)} />;
  return (
    <>
      <PageHeader back={{ href: "/team/applications", label: t("back") }} title={t("title")} description={t("intro")} />
      {MESSAGE_CHANNELS.map((channel) => {
        const list = templates.filter((template) => template.channel === channel);
        return (
          <SectionCard
            key={channel}
            icon={ICONS[channel] as typeof Mail}
            title={t(channel)}
            action={
              mayAdd && (
                <Button variant="outline" size="sm" onClick={() => setEditing(blank(channel))}>
                  <Plus aria-hidden />
                  {t("add")}
                </Button>
              )
            }
          >
            {list.length === 0 && <p className="text-[13px] text-(--s-subtle)">{t("none")}</p>}
            <ul className="flex flex-col">
              {list.map((template) => {
                const { id, version, name, category, department, job, subject, body, departmentId, jobId, mayChange } = template;
                const place = department ?? job;
                const values = { channel, category, name, departmentId, jobId, subject, body };
                return (
                  <li key={id} className="flex items-center gap-1 border-b border-(--s-line-soft) py-2.5 last:border-b-0">
                    <span className="min-w-0 flex-1">
                      <b className="block text-sm [overflow-wrap:anywhere] text-(--s-ink)">
                        <bdi>{name}</bdi>
                      </b>
                      <span className="block text-xs text-(--s-subtle)">
                        {t(`categories.${category}`)} · <bdi>{place ? say(place, locale) : t("everyJob")}</bdi>
                        {(!body.ar || !body.en) && <> · {t(body.ar ? "onlyAr" : "onlyEn")}</>}
                      </span>
                    </span>
                    {mayAdd && (
                      <IconButton aria-label={t("copy", { name })} title={t("copy", { name })} onClick={() => setEditing({ ...values, current: null, name: t("copyName", { name }).slice(0, 80) })}>
                        <Copy aria-hidden />
                      </IconButton>
                    )}
                    {mayChange && (
                      <>
                        <IconButton aria-label={t("edit", { name })} title={t("edit", { name })} onClick={() => setEditing({ ...values, current: { id, version }, place: place ?? undefined })}>
                          <Pencil aria-hidden />
                        </IconButton>
                        <Confirm
                          trigger={
                            <IconButton aria-label={t("remove", { name })}>
                              <Trash2 aria-hidden />
                            </IconButton>
                          }
                          title={t("removeAsk", { name })}
                          body={t("removeBody")}
                          action={t("removeAction")}
                          pending={pending}
                          onConfirm={(close) => run(() => archiveTemplate(id), t("removed"), close)}
                        />
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </SectionCard>
        );
      })}
    </>
  );
}
