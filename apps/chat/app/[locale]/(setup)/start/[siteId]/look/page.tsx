import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { readChatSettings } from "@workspace/chat-agent";
import { StepHead } from "@/components/setup/step-head";
import { Steps } from "@/components/setup/steps";
import { redirect } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/routing";
import { requireSite } from "@/lib/auth/session.server";
import { DEFAULT_COLOR } from "@/lib/default-look.lib";
import { LookForm } from "./look-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("setup.steps");
  return { title: t("look") };
}

export default async function LookPage({ params }: PageProps<"/[locale]/start/[siteId]/look">) {
  const { scope, publicKey, ready } = await requireSite((await params).siteId);
  const locale = resolveLocale(await getLocale());
  if (!ready) return redirect({ href: `/start/${scope.siteId}`, locale });
  const { name, welcome, color, icon, side, theme } = (await readChatSettings(scope)).settings;
  const t = await getTranslations("setup.look");
  return (
    <>
      <Steps now="look" site={{ siteId: scope.siteId, ready }} />
      <StepHead title={t("title")} description={t("body")} />
      <LookForm siteId={scope.siteId} publicKey={publicKey} look={{ name, welcome: welcome[locale], color: color ?? DEFAULT_COLOR, icon, side, theme: theme ?? "light" }} />
    </>
  );
}
