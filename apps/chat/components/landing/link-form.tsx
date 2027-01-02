import { getLocale, getTranslations } from "next-intl/server";
import { CHAT_TRIAL } from "@workspace/chat-agent";
import { Button, Field, TextInput } from "@/components/ui";
import { localePath, resolveLocale } from "@/i18n/routing";

/** The link first: the form is a plain address, so it works before the page's code loads and survives signing up. */
export async function StartLinkForm({ id, typed }: { id: string; typed?: string }) {
  const [t, locale] = await Promise.all([getTranslations("landing"), getLocale().then(resolveLocale)]);
  return (
    <div className="w-full">
      <form action={localePath("/start/new", locale)} className="flex w-full flex-col gap-3">
        <Field label={t("link")} htmlFor={id} className="text-start">
          <TextInput id={id} name="site" defaultValue={typed} inputMode="url" autoComplete="url" autoCapitalize="none" spellCheck={false} dir="ltr" required maxLength={300} placeholder={t("placeholder")} className="h-[52px] text-base" />
        </Field>
        <Button type="submit" size="wide">
          {t("submit")}
        </Button>
      </form>
      <p className="mt-3 text-[13.5px] text-(--s-muted)">{t("note", { days: CHAT_TRIAL.days, replies: CHAT_TRIAL.replies })}</p>
    </div>
  );
}
