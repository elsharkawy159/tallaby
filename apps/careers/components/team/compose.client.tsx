"use client";

import { useState } from "react";
import { AlertCircle, Mail, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@workspace/ui/components/dialog";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { buildWhatsAppUrl } from "@workspace/ui/lib/contact";
import { fillMessage, MESSAGE_LENGTH, MESSAGE_LOCALES, wordsLeft, type CareersLocale, type MessageChannel } from "@workspace/lib/careers";
import type { Composer, MessageTemplate } from "@workspace/lib/careers/server";
import { sendMessage } from "@/actions/messages";
import { Button, Field, FieldRow, Note, SelectInput, TextArea, TextInput } from "@/components/ui";
import { useChange } from "@/lib/team/use-change.client";

type Draft = { id: string; locale: CareersLocale; template: MessageTemplate | null; subject: string; body: string };

/** Writes to an applicant from a template or from nothing. An email is sent for them; WhatsApp opens with the text and they send it there. */
export function Compose({ applicationId, channel, to, composer }: { applicationId: string; channel: MessageChannel; /** The email address, or the phone. */ to: string; composer: Composer }) {
  const t = useTranslations("team.compose");
  const tCommon = useTranslations("common");
  const { pending, run } = useChange();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const fits = (locale: CareersLocale) => composer.templates.filter((template) => template.channel === channel && template.body[locale]);
  const from = (template: MessageTemplate | null, locale: CareersLocale) => ({
    template,
    subject: template ? fillMessage(template.subject[locale], composer.values[locale]) : "",
    body: template ? fillMessage(template.body[locale], composer.values[locale]) : "",
  });
  const toggle = (next: boolean) => {
    if (next) setDraft({ id: crypto.randomUUID(), locale: composer.locale, ...from(fits(composer.locale).find(({ category }) => category === "first_contact") ?? null, composer.locale) });
    setOpen(next);
  };
  const edit = (change: Partial<Draft>) => setDraft((now) => now && { ...now, ...change });
  /** Another language: the same template in it, or what was typed when it has none. */
  const speak = (locale: CareersLocale) => draft && edit({ locale, ...(draft.template?.body[locale] ? from(draft.template, locale) : { template: null }) });

  const left = draft ? [...new Set([...wordsLeft(draft.subject), ...wordsLeft(draft.body)])] : [];
  const ready = draft !== null && left.length === 0 && draft.body.trim() !== "" && (channel === "whatsapp" || draft.subject.trim() !== "");
  const send = () => {
    if (!draft || !ready) return;
    const { id, locale, template, subject, body } = draft;
    run(() => sendMessage(applicationId, { id, channel, locale, subject, body, template: template && { id: template.id, version: template.version } }), t(channel === "email" ? "sent" : "opened"), () => setOpen(false));
  };
  const Icon = channel === "email" ? Mail : WhatsAppIcon;
  const chat = channel === "whatsapp" && draft && ready ? buildWhatsAppUrl(to, draft.body.trim()) : null;
  return (
    <Dialog open={open} onOpenChange={toggle}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Icon aria-hidden />
          {t(channel)}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon("close")} className="max-h-[92dvh] overflow-y-auto rounded-(--s-r-dialog) border-(--s-line) bg-(--s-surface) sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle className="text-(--s-ink)">{t(`${channel}Title`)}</DialogTitle>
          <DialogDescription>
            {t("to")} <bdi dir="ltr">{to}</bdi>
          </DialogDescription>
        </DialogHeader>
        {draft && (
          <form
            method="post"
            onSubmit={(event) => {
              event.preventDefault();
              if (channel === "email") send();
            }}
            className="flex flex-col gap-4"
          >
            <FieldRow>
              <Field label={t("language")} htmlFor="message-locale">
                <SelectInput id="message-locale" value={draft.locale} onChange={(event) => speak(event.target.value as CareersLocale)}>
                  {MESSAGE_LOCALES.map((locale) => (
                    <option key={locale} value={locale}>
                      {t(`languages.${locale}`)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
              <Field label={t("template")} htmlFor="message-template">
                <SelectInput id="message-template" value={draft.template?.id ?? ""} onChange={(event) => edit(from(fits(draft.locale).find(({ id }) => id === event.target.value) ?? null, draft.locale))}>
                  <option value="">{t("noTemplate")}</option>
                  {fits(draft.locale).map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            </FieldRow>
            {channel === "email" && (
              <Field label={t("subject")} htmlFor="message-subject">
                <TextInput id="message-subject" dir={draft.locale === "ar" ? "rtl" : "ltr"} required maxLength={300} value={draft.subject} onChange={(event) => edit({ subject: event.target.value })} />
              </Field>
            )}
            <Field label={t("body")} htmlFor="message-body">
              <TextArea id="message-body" dir={draft.locale === "ar" ? "rtl" : "ltr"} required maxLength={MESSAGE_LENGTH[channel]} value={draft.body} onChange={(event) => edit({ body: event.target.value })} className="min-h-56" />
            </Field>
            {left.length > 0 && (
              <Note tone="amber" icon={AlertCircle} role="status">
                {t("left")} <bdi dir="ltr">{left.map((word) => `{${word}}`).join(" ")}</bdi>
              </Note>
            )}
            {channel === "email" ? (
              <>
                <p className="text-xs text-(--s-subtle)">
                  {composer.replyTo ? (
                    <>
                      {t("replies")} <bdi dir="ltr">{composer.replyTo}</bdi>
                    </>
                  ) : (
                    t("repliesShared")
                  )}
                </p>
                <Button type="submit" disabled={pending || !ready}>
                  <Send aria-hidden className="rtl:-scale-x-100" />
                  {t("send")}
                </Button>
              </>
            ) : (
              <>
                <p className="text-xs text-(--s-subtle)">{t("whatsappNote")}</p>
                {chat ? (
                  // A real link: browsers block a window opened after waiting for the server.
                  <Button asChild variant="solid">
                    <a href={chat} target="_blank" rel="noreferrer" onClick={send}>
                      <WhatsAppIcon aria-hidden />
                      {t("open")}
                    </a>
                  </Button>
                ) : (
                  <Button variant="solid" disabled>
                    <WhatsAppIcon aria-hidden />
                    {t("open")}
                  </Button>
                )}
              </>
            )}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
