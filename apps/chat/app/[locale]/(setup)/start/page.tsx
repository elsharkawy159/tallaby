import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { listOwnSites } from "@workspace/chat-agent";
import { Steps } from "@/components/setup/steps";
import { redirect } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/session.server";
import { stepOf } from "@/lib/setup-step.lib";
import { LinkForm } from "./link-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("setup.link");
  return { title: t("title") };
}

/** The first step, or back to where they left. */
export default async function StartPage({ searchParams }: PageProps<"/[locale]/start">) {
  const [site] = await listOwnSites(await requireUser());
  if (site) return redirect({ href: stepOf(site), locale: await getLocale() });
  const { site: typed } = await searchParams;
  return (
    <>
      <Steps now="link" />
      <LinkForm typed={typeof typed === "string" ? typed.slice(0, 300) : ""} />
    </>
  );
}
