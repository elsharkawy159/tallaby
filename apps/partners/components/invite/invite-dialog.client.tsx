"use client";

import { useId, useState } from "react";
import { AlertCircle, UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cleanLinkSource, LINK_SOURCE_MAX } from "@workspace/lib/referrals";
import { INVITE_DAYS, partnerInviteSchema, type InviteLocale, type PartnerInviteInput } from "@workspace/lib/sales/invites";
import { Dialog, DialogContent, DialogTrigger } from "@workspace/ui/components/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@workspace/ui/components/tabs";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { inviteMerchant, type InviteAnswer } from "@/actions/invites";
import { CopyField, ShareOnWhatsapp } from "@/components/share-link.client";
import { Button, Field, invalidProps, Note, TextInput } from "@/components/ui";
import { PhoneField } from "@/components/ui/phone-field.client";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { FacebookIcon } from "./facebook-icon";
import { FIELD_ERRORS, whatsappInvite, type InviteValues } from "./invite.lib";
import { AnotherButton, EmailField, InviteDone, InviteErrorNote, isAwaited, LocaleField, NameField, SlowNote, SUBMIT, SubmitInvite, useInviteError, useInviteWindow, useSlow, WindowTitle } from "./invite-parts.client";

const FAILED: InviteAnswer = { error: "generic" };
type Message = ReturnType<typeof whatsappInvite>;

/**
 * The note of a WhatsApp message that was opened, kept beside the window: one that wasn't saved
 * is still there, and said, on another tab and when the window opens again.
 */
function useWhatsappNote(onAnswer: (answer: InviteAnswer) => void) {
  const [opened, setOpened] = useState<Message | null>(null);
  const [tries, setTries] = useState(0);
  const { pending: running, result, run, reset } = useServerAction(inviteMerchant, FAILED, onAnswer);
  const pending = isAwaited(running, result);
  const [waiting, setWaiting] = useState(false);
  const slow = useSlow(pending, setWaiting);
  return {
    opened,
    pending,
    slow,
    /** It must be waited for. */
    waiting,
    tries,
    error: pending ? null : result?.error,
    /** Not saved, or not yet since it failed. */
    unsaved: opened !== null && Boolean(result?.error),
    save(message: Message) {
      setOpened(message);
      setTries(tries + 1);
      run(message.note);
    },
    clear() {
      setOpened(null);
      reset();
    },
  };
}
type WhatsappNote = ReturnType<typeof useWhatsappNote>;

/** A partner's own link and code, and the WhatsApp message with that link in each language. */
export type Ways = { url: string; code: string; messages: Record<InviteLocale, string> };
type Props = {
  ways: Ways;
  /** `bar`: the site's header, where a phone only has room for the icon. `again`: a row of the list, with what is known of that merchant. */
  place: "bar" | "page" | "again";
  again?: InviteValues;
  /** Whose row it is, for who can't see the row. */
  label?: string;
};

const TAB =
  "h-(--s-h-tab) flex-none rounded-full border-(--s-field) px-3.5 text-[13px] font-semibold text-(--s-muted) hover:text-(--s-ink) focus-visible:ring-0 focus-visible:outline-[3px] focus-visible:outline-(--s-focus) data-[state=active]:border-transparent data-[state=active]:bg-(--s-solid) data-[state=active]:text-(--s-solid-fg) dark:text-(--s-muted) dark:data-[state=active]:border-transparent dark:data-[state=active]:bg-(--s-solid) dark:data-[state=active]:text-(--s-solid-fg) max-[600px]:h-10 max-[600px]:flex-1 max-[600px]:px-2";
/** Every tab stays, so nothing that was typed is lost by looking at another. */
const PANEL = "flex flex-col gap-4 data-[state=inactive]:hidden";

/** The partner's window for inviting a merchant: their link, an email from Tallaby, or a WhatsApp message they send themselves. */
export function InviteDialog({ ways, place, again, label }: Props) {
  const t = useTranslations("invite");
  const tCommon = useTranslations("common");
  const say = useInviteError();
  const { open, busy, setBusy, onOpenChange, onAnswer } = useInviteWindow();
  const note = useWhatsappNote(onAnswer);
  const [tab, setTab] = useState<string>(again?.channel ?? "share");
  const change = (next: boolean) => {
    if (busy || note.waiting) return;
    if (next) {
      if (!note.pending && !note.unsaved) note.clear();
      setTab(again?.channel ?? "share");
    }
    onOpenChange(next);
  };
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        {place === "again" ? (
          <Button variant="mini" size="sm" aria-label={label}>
            {t("again")}
          </Button>
        ) : place === "bar" ? (
          <Button variant="solid" size="sm" aria-label={t("open")} className="me-1 max-[600px]:size-10 max-[600px]:px-0">
            <UserPlus aria-hidden />
            <span className="max-[600px]:hidden">{t("open")}</span>
          </Button>
        ) : (
          <Button>
            <UserPlus aria-hidden />
            {t("open")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent closeLabel={tCommon("close")} className="gap-4 max-[600px]:p-4 sm:max-w-[520px]">
        <WindowTitle title={t("title")} body={t("body")} />
        {tab !== "whatsapp" && note.opened && note.error && (
          <div className="flex flex-col items-start gap-2">
            <Note role="alert" tone="danger" icon={AlertCircle}>
              {t("whatsapp.notSaved")} {say(note.error)}
            </Note>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTab("whatsapp");
                note.save(note.opened!);
              }}
            >
              {t("whatsapp.saveAgain")}
            </Button>
          </div>
        )}
        <Tabs value={tab} onValueChange={setTab} className="gap-4">
          <TabsList aria-label={t("tabs")} className="h-auto w-full justify-start gap-1.5 border-0 bg-transparent p-1 sm:w-full md:h-auto">
            <TabsTrigger value="share" className={TAB}>
              {t("share.tab")}
            </TabsTrigger>
            <TabsTrigger value="email" className={TAB}>
              {t("email.tab")}
            </TabsTrigger>
            <TabsTrigger value="whatsapp" className={TAB}>
              <WhatsAppIcon aria-hidden />
              {t("whatsapp.tab")}
            </TabsTrigger>
          </TabsList>
          <TabsContent forceMount value="share" className={PANEL}>
            <Share ways={ways} />
          </TabsContent>
          <TabsContent forceMount value="email" className={PANEL}>
            <ByEmail initial={again?.channel === "email" ? again : undefined} onBusy={setBusy} onAnswer={onAnswer} />
          </TabsContent>
          <TabsContent forceMount value="whatsapp" className={PANEL}>
            <ByWhatsapp initial={again?.channel === "whatsapp" ? again : undefined} messages={ways.messages} note={note} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

const Lead = ({ children }: { children: React.ReactNode }) => <p className="text-[13px] leading-[1.7] text-pretty text-(--s-muted)">{children}</p>;

function Share({ ways: { url: plain, code } }: { ways: Ways }) {
  const t = useTranslations("invite.share");
  const id = useId();
  const [source, setSource] = useState("");
  const name = cleanLinkSource(source);
  // As `partnerLinkUrl` writes it.
  const url = name ? `${plain}?l=${encodeURIComponent(name)}` : plain;
  const tInvite = useTranslations("invite");
  const tLink = useTranslations("overview.link");
  return (
    <>
      <Lead>{t("body")}</Lead>
      <Field label={t("source")} hint={tInvite("optional")} note={t("sourceNote")} htmlFor={id}>
        <TextInput id={id} value={source} maxLength={LINK_SOURCE_MAX} autoComplete="off" autoCapitalize="none" spellCheck={false} dir="auto" onChange={(event) => setSource(event.target.value)} />
      </Field>
      <CopyField key={url} value={url} label={tLink("title")} texts="overview.link">
        <ShareOnWhatsapp url={url} />
        <Button asChild variant="outline" className="max-[600px]:flex-1">
          <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">
            <FacebookIcon />
            {t("facebook")}
          </a>
        </Button>
      </CopyField>
      <div className="flex flex-col gap-2">
        <b className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("code")}</b>
        <CopyField value={code} label={t("code")} texts="invite.code" />
      </div>
    </>
  );
}

function ByEmail({ initial, onBusy, onAnswer }: { initial?: InviteValues; onBusy: (busy: boolean) => void; onAnswer: (answer: InviteAnswer) => void }) {
  const t = useTranslations("invite.email");
  const fields = useFields();
  const say = useInviteError();
  // Another one starts with an empty form.
  const [first, setFirst] = useState(true);
  const { pending, result, run, reset } = useServerAction(inviteMerchant, FAILED, onAnswer);
  const slow = useSlow(isAwaited(pending, result), onBusy);
  const error = pending ? null : result?.error;
  if (result?.error === null) {
    return (
      <InviteDone message={t("done")}>
        <AnotherButton
          onClick={() => {
            setFirst(false);
            reset();
          }}
        />
      </InviteDone>
    );
  }
  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-4"
      onInput={(event) => {
        fields.onInput(event);
        // What was said about the address before is no longer about this one.
        if (error && FIELD_ERRORS.includes(error)) reset();
      }}
      onSubmit={onSubmitFields((field, form) => {
        if (pending) return;
        const input: PartnerInviteInput = { channel: "email", email: field("email"), merchantName: field("merchantName"), locale: field("locale") as InviteLocale };
        if (!fields.accepts(partnerInviteSchema, input, form)) return;
        run(input);
      })}
    >
      <Lead>{t("body", { days: INVITE_DAYS.partner })}</Lead>
      <EmailField fields={fields} initial={first ? initial?.email : ""} refused={error && FIELD_ERRORS.includes(error) && say(error)} focused={!first} />
      <NameField fields={fields} initial={first ? initial?.merchantName : ""} />
      <LocaleField fields={fields} initial={initial?.locale} />
      <InviteErrorNote error={error} say={say} />
      <SlowNote slow={slow} />
      <SubmitInvite pending={pending} />
    </form>
  );
}

/** Opens WhatsApp first, inside the press, or the browser would block it; the note is saved either way. The number stays in this browser: its field has no name, so no form can send it. */
function ByWhatsapp({ initial, messages, note }: { initial?: InviteValues; messages: Ways["messages"]; note: WhatsappNote }) {
  const t = useTranslations("invite.whatsapp");
  const fields = useFields();
  const say = useInviteError();
  const pageLocale = useLocale() as InviteLocale;
  const [locale, setLocale] = useState<InviteLocale>(initial?.locale ?? pageLocale);
  const [first, setFirst] = useState(true);
  const [number, setNumber] = useState("");
  const [numberWrong, setNumberWrong] = useState(false);
  const numberId = fields.id("number");
  const error = numberWrong && t("numberWrong");

  const { opened, pending, error: failed } = note;
  if (opened) {
    return (
      <InviteDone
        key={note.tries}
        tone={failed ? "danger" : pending ? "default" : "success"}
        message={failed ? `${t("notSaved")} ${say(failed)}` : t(pending ? "saving" : "done")}
      >
        <Button asChild variant="outline">
          <a href={opened.href} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon aria-hidden />
            {t("reopen")}
          </a>
        </Button>
        {failed && (
          <Button variant="outline" onClick={() => note.save(opened)}>
            {t("saveAgain")}
          </Button>
        )}
        {/* Also after a failure, without the note: it may never be saved, as when the day is full. */}
        {!pending && (
          <AnotherButton
            onClick={() => {
              setFirst(false);
              setNumber("");
              note.clear();
            }}
          />
        )}
        <SlowNote slow={note.slow} />
      </InviteDone>
    );
  }
  return (
    <form
      method="post"
      noValidate
      className="flex flex-col gap-4"
      onInput={fields.onInput}
      onSubmit={onSubmitFields((field, form) => {
        const invite = whatsappInvite({ number, name: field("merchantName"), locale, text: messages[locale], noteKey: crypto.randomUUID() });
        const nameIsFine = fields.accepts(partnerInviteSchema, invite.note, form);
        setNumberWrong(!number);
        if (!number) return document.getElementById(numberId)?.focus();
        if (!nameIsFine) return;
        window.open(invite.href, "_blank", "noopener,noreferrer");
        note.save(invite);
      })}
    >
      <Lead>{t("body")}</Lead>
      <Field label={t("number")} note={t("numberNote")} htmlFor={numberId} error={error}>
        <PhoneField
          id={numberId}
          autoFocus={!first}
          defaultCountry="EG"
          autoComplete="off"
          onValueChange={(value) => {
            setNumber(value);
            setNumberWrong(false);
          }}
          {...invalidProps(numberId, error)}
        />
      </Field>
      <NameField inNote fields={fields} initial={first ? initial?.merchantName : ""} />
      <LocaleField fields={fields} initial={locale} onPick={setLocale} />
      <div className="flex flex-col gap-2">
        <b className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("preview")}</b>
        <p lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="rounded-(--s-r-field) bg-(--s-tint) px-3.5 py-3 text-[13px] leading-[1.8] text-(--s-body) [overflow-wrap:anywhere]">
          {messages[locale]}
        </p>
      </div>
      <Button type="submit" className={`self-start ${SUBMIT}`}>
        <WhatsAppIcon aria-hidden fill="currentColor" />
        {t("send")}
      </Button>
    </form>
  );
}
