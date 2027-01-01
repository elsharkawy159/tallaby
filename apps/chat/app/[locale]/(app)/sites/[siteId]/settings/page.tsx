import type { Metadata } from "next";
import { Code, Power, SlidersHorizontal, Trash2 } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { mayHideCredit, readChatSettings } from "@workspace/chat-agent";
import { pauseChat } from "@/actions/site";
import { RowButton } from "@/components/manage/row-button.client";
import { Button, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireSite } from "@/lib/auth/session.server";
import { DeleteForm } from "./delete-form.client";
import { OptionsForm } from "./options-form.client";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("manage.nav"))("settings") };
}

export default async function SettingsPage({ params }: PageProps<"/[locale]/sites/[siteId]/settings">) {
  const { scope, host } = await requireSite((await params).siteId);
  const { siteId } = scope;
  const [t, { settings, paused }, canHideCredit] = await Promise.all([getTranslations("manage.settings"), readChatSettings(scope), mayHideCredit(scope)]);
  const { tone, dailyCap, perVisitorDaily, whatsapp, hiddenPaths, lift, can, showCredit } = settings;
  return (
    <>
      <SectionCard icon={Power} tone={paused ? "danger" : "success"} title={t(paused ? "paused" : "on")} description={t(paused ? "pausedBody" : "onBody")}>
        <div className="flex flex-wrap items-start gap-2">
          <RowButton action={pauseChat.bind(null, siteId, !paused)}>{t(paused ? "resume" : "pause")}</RowButton>
        </div>
      </SectionCard>
      <SectionCard icon={SlidersHorizontal} title={t("title")}>
        <OptionsForm siteId={siteId} options={{ tone, dailyCap, perVisitorDaily, whatsapp, hiddenPaths, lift, can, showCredit }} canHideCredit={canHideCredit} />
      </SectionCard>
      <SectionCard icon={Code} title={t("code")} description={t("codeBody")}>
        <Button asChild variant="outline" className="self-start">
          <Link href={`/start/${siteId}/install`}>{t("openCode")}</Link>
        </Button>
      </SectionCard>
      <SectionCard icon={Trash2} tone="danger" title={t("delete")} description={t("deleteBody")}>
        <DeleteForm siteId={siteId} host={host} />
      </SectionCard>
    </>
  );
}
