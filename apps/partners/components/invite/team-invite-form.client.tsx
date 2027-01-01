"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { INVITE_INDUSTRIES, INVITE_LINKS_MAX, teamInviteSchema, type InviteIndustry, type InviteLocale, type TeamInviteInput } from "@workspace/lib/sales/invites";
import { Dialog, DialogContent, DialogTrigger } from "@workspace/ui/components/dialog";
import { inviteMerchantAsTeam, type InviteAnswer } from "@/actions/invites";
import { Button, Field, FieldRow, invalidProps, SelectInput, TextInput } from "@/components/ui";
import { fieldClass } from "@/components/ui/fields";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { FIELD_ERRORS, type InviteValues } from "./invite.lib";
import { AnotherButton, EmailField, InviteDone, InviteErrorNote, isAwaited, LocaleField, NameField, SlowNote, SubmitInvite, useInviteError, useInviteWindow, useSlow, WindowTitle } from "./invite-parts.client";

const FAILED: InviteAnswer = { error: "generic" };
const AREA = `${fieldClass} h-auto min-h-[76px] resize-y py-2.5 leading-[1.7]`;

/** An employee's form: the email the merchant gets, and what the employee knows of them. From a lead it invites that lead's own email, and no other merchant after it. */
export function TeamInviteForm({ initial, onBusy, onAnswer }: { initial?: InviteValues; onBusy?: (busy: boolean) => void; onAnswer?: (answer: InviteAnswer) => void }) {
  const t = useTranslations("team.invites");
  const tInvite = useTranslations("invite");
  const tLeads = useTranslations("team.leads");
  const fields = useFields();
  const { id, isWrong } = fields;
  const say = useInviteError(useTranslations("team.invites.errors"));
  // Another one starts with an empty form.
  const [first, setFirst] = useState(true);
  const { pending, result, run, reset } = useServerAction(inviteMerchantAsTeam, FAILED, onAnswer);
  const slow = useSlow(isAwaited(pending, result), onBusy);
  const error = pending ? null : result?.error;
  const known = first ? initial : undefined;
  const leadId = initial?.leadId;
  // Only a lead's window is refused for these: somebody else has the lead now, or its email was changed.
  const lost = leadId !== undefined && error === "invalid" ? ((["leadId", "email"] as const).find((name) => result?.error && result.fields?.includes(name)) ?? null) : null;
  if (result?.error === null) {
    return (
      <InviteDone message={leadId ? tLeads("invite.done") : t("done")}>
        {!leadId && (
          <AnotherButton
            onClick={() => {
              setFirst(false);
              reset();
            }}
          />
        )}
      </InviteDone>
    );
  }
  const wrong = (name: "businessName" | "phone" | "website" | "socialLinks" | "note") => isWrong(name) && t(`wrong.${name}`, { max: INVITE_LINKS_MAX });
  const text = (name: "businessName" | "phone" | "website") => ({ id: id(name), name, defaultValue: known?.[name] ?? "", autoComplete: "off", ...invalidProps(id(name), wrong(name)) });
  const optional = tInvite("optional");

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
        const input: TeamInviteInput = {
          email: field("email"),
          merchantName: field("merchantName"),
          locale: field("locale") as InviteLocale,
          businessName: field("businessName"),
          phone: field("phone"),
          industry: field("industry") as InviteIndustry | "",
          website: field("website"),
          socialLinks: field("socialLinks").split("\n"),
          note: field("note"),
          ...(leadId && { leadId }),
        };
        if (!fields.accepts(teamInviteSchema, input, form)) return;
        run(input);
      })}
    >
      <FieldRow>
        <EmailField fields={fields} initial={known?.email} refused={error && FIELD_ERRORS.includes(error) && say(error)} focused={!first} fixed={leadId && tLeads("invite.emailNote")} />
        <LocaleField fields={fields} initial={known?.locale} />
      </FieldRow>
      <FieldRow>
        <NameField fields={fields} initial={known?.merchantName} />
        <Field label={t("business")} hint={optional} htmlFor={id("businessName")} error={wrong("businessName")}>
          <TextInput {...text("businessName")} />
        </Field>
      </FieldRow>
      <FieldRow>
        <Field label={t("phone")} hint={optional} htmlFor={id("phone")} error={wrong("phone")}>
          <TextInput {...text("phone")} type="tel" dir="ltr" className="text-start" />
        </Field>
        <Field label={t("industry")} hint={optional} htmlFor={id("industry")}>
          <SelectInput id={id("industry")} name="industry" defaultValue={known?.industry ?? ""}>
            <option value="">{t("pickIndustry")}</option>
            {INVITE_INDUSTRIES.map((industry) => (
              <option key={industry} value={industry}>
                {t(`industries.${industry}`)}
              </option>
            ))}
          </SelectInput>
        </Field>
      </FieldRow>
      <Field label={t("website")} hint={optional} htmlFor={id("website")} error={wrong("website")}>
        <TextInput {...text("website")} inputMode="url" dir="ltr" className="text-start" />
      </Field>
      <FieldRow>
        <Field label={t("social")} hint={optional} note={t("socialNote", { max: INVITE_LINKS_MAX })} htmlFor={id("socialLinks")} error={wrong("socialLinks")}>
          <textarea id={id("socialLinks")} name="socialLinks" dir="ltr" rows={3} defaultValue={known?.socialLinks?.join("\n")} className={AREA} {...invalidProps(id("socialLinks"), wrong("socialLinks"))} />
        </Field>
        <Field label={t("note")} hint={optional} htmlFor={id("note")} error={wrong("note")}>
          <textarea id={id("note")} name="note" rows={3} defaultValue={known?.note ?? ""} className={AREA} {...invalidProps(id("note"), wrong("note"))} />
        </Field>
      </FieldRow>
      <InviteErrorNote error={error} say={(code) => (lost ? tLeads(lost === "leadId" ? "errors.not_found" : "invite.emailChanged") : say(code))} />
      <SlowNote slow={slow} />
      <SubmitInvite pending={pending} />
    </form>
  );
}

/** The same form in a window, with what is known of the merchant of a row. */
export function TeamInviteAgain({ again, label }: { again: InviteValues; label: string }) {
  const t = useTranslations("team.invites");
  const tInvite = useTranslations("invite");
  const tCommon = useTranslations("common");
  const { open, onOpenChange, setBusy, onAnswer } = useInviteWindow();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="mini" size="sm" aria-label={label}>
          {tInvite("again")}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={tCommon("close")} className="gap-4 max-[600px]:p-4 sm:max-w-[640px]">
        <WindowTitle title={t("title")} body={t("private")} />
        <TeamInviteForm initial={again} onBusy={setBusy} onAnswer={onAnswer} />
      </DialogContent>
    </Dialog>
  );
}
