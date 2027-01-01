"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { CONTACT_KINDS, HAND_STATUSES, isDue, type ContactKind, type LeadStatus } from "@workspace/lib/sales/leads";
import { recordContact } from "@/actions/leads";
import { Button, Field, FieldRow, invalidProps, Note, SelectInput, TextInput } from "@/components/ui";
import { formatDate } from "@/lib/i18n/format.lib";
import { useFields } from "@/lib/use-fields.client";
import { onSubmitFields, useServerAction } from "@/lib/use-server-action.client";
import { AREA, LeadRefusal } from "./lead-fields.client";
import { contactFormSchema, contactInput, nextDay, type ContactForm, type LeadFacts } from "./leads.lib";

type Answer = Awaited<ReturnType<typeof recordContact>>;

/** How a contact went, in one short form. `opened`: an app was just opened for it, and nothing says yet that they talked. */
export function RecordContact({ lead, today, kind: first, opened, onClose }: { lead: LeadFacts; today: string; kind: ContactKind; opened: boolean; onClose: () => void }) {
  const t = useTranslations("team.leads.contact");
  const tKinds = useTranslations("team.leads.kinds");
  const tStatuses = useTranslations("team.leads.statuses");
  const tInvite = useTranslations("invite");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const fields = useFields();
  const { id, isWrong } = fields;
  const [kind, setKind] = useState(first);
  // Null until somebody changes it: the page may come again with another day. `was`: the one they changed.
  const [picked, setPicked] = useState<{ day: string; was: string } | null>(null);
  const savedDay = nextDay(lead.nextFollowUp, today);
  const shownDay = picked?.day ?? savedDay;
  const pickDay = (day: string) => {
    const was = picked?.was ?? savedDay;
    // Back to where they started is no change.
    setPicked(day === was ? null : { day, was });
  };
  const [tried, setTried] = useState<{ form: string; entryKey: string } | null>(null);
  const box = useRef<HTMLFormElement>(null);
  const { pending, result, run, reset } = useServerAction(recordContact, { error: "generic" } as Answer, ({ error }) => {
    if (error !== null) return;
    toast.success(t("saved"));
    onClose();
  });
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: "center" });
  }, []);
  const refused = !pending && result?.error ? result : null;
  const wrong = (name: "text" | "nextFollowUp", words: string) => (isWrong(name) || refused?.fields?.includes(name)) && words;
  const [textError, dayError] = [wrong("text", t("noteNeeded")), wrong("nextFollowUp", t("nextWrong"))];
  // A new lead is "contacted" by itself once it was.
  const unchanged = lead.status === "new" && kind !== "note" ? tStatuses("contacted") : t("same", { status: tStatuses(lead.status) });
  const nextNote = isDue(lead.nextFollowUp, today) ? t(kind === "note" ? "dueNote" : "dueContact", { date: formatDate(`${lead.nextFollowUp}T12:00:00Z`, locale) }) : t("nextNote");

  return (
    <form
      ref={box}
      tabIndex={-1}
      aria-label={t("formTitle")}
      method="post"
      noValidate
      className="flex flex-col gap-4 rounded-(--s-r-field) border border-(--s-line) p-4 outline-none max-[600px]:p-3"
      onInput={(event) => {
        fields.onInput(event);
        if (refused?.error === "invalid") reset();
      }}
      onSubmit={onSubmitFields((field, form) => {
        if (pending) return;
        const typed: ContactForm = { kind, status: field("status") as LeadStatus | "", text: field("text"), nextFollowUp: picked?.day ?? null };
        if (!fields.accepts(contactFormSchema(today), { ...typed, nextFollowUp: shownDay }, form)) return;
        // The same form sent again, after an answer that was lost, is the same contact.
        const same = JSON.stringify(typed);
        const { entryKey } = tried?.form === same ? tried : { entryKey: crypto.randomUUID() };
        setTried({ form: same, entryKey });
        run(contactInput(typed, lead, today, entryKey));
      })}
    >
      {opened && <Note>{t("opened")}</Note>}
      <FieldRow>
        <Field label={t("kind")} htmlFor={id("kind")}>
          <SelectInput id={id("kind")} name="kind" value={kind} onChange={(event) => setKind(event.target.value as ContactKind)}>
            {CONTACT_KINDS.map((one) => (
              <option key={one} value={one}>
                {tKinds(one)}
              </option>
            ))}
          </SelectInput>
        </Field>
        {HAND_STATUSES.includes(lead.status) && (
          <Field label={t("outcome")} htmlFor={id("status")}>
            <SelectInput id={id("status")} name="status" defaultValue="">
              <option value="">{unchanged}</option>
              {HAND_STATUSES.filter((status) => status !== lead.status && status !== "new" && !(lead.status === "new" && kind !== "note" && status === "contacted")).map((status) => (
                <option key={status} value={status}>
                  {tStatuses(status)}
                </option>
              ))}
            </SelectInput>
          </Field>
        )}
      </FieldRow>
      <Field label={t("note")} hint={kind !== "note" && tInvite("optional")} htmlFor={id("text")} error={textError}>
        <textarea id={id("text")} name="text" rows={2} dir="auto" className={`${AREA} text-start`} {...invalidProps(id("text"), textError)} />
      </Field>
      <Field label={t("next")} hint={tInvite("optional")} note={nextNote} htmlFor={id("nextFollowUp")} error={dayError} className="max-w-[300px] max-[600px]:max-w-none">
        <TextInput id={id("nextFollowUp")} name="nextFollowUp" type="date" min={today} value={shownDay} onChange={(event) => pickDay(event.target.value)} className="text-start" {...invalidProps(id("nextFollowUp"), dayError)} />
      </Field>
      {refused && <LeadRefusal refused={refused} />}
      <div className="flex flex-wrap gap-2 max-[600px]:[&>*]:flex-1">
        <Button type="submit" aria-disabled={pending || undefined} aria-busy={pending}>
          {t(pending ? "saving" : "save")}
        </Button>
        <Button variant="outline" aria-disabled={pending || undefined} onClick={() => !pending && onClose()}>
          {tCommon("cancel")}
        </Button>
      </div>
    </form>
  );
}
