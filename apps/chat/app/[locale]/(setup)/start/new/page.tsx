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

/** The first step, or back to where they left. `new`: one more website; the server holds the plan's limit. */
export default async function StartPage({ searchParams }: PageProps<"/[locale]/start/new">) {
  const [site] = await listOwnSites(await requireUser());
  const { site: typed, new: another } = await searchParams;
  if (site && !another) return redirect({ href: stepOf(site), locale: await getLocale() });
  return (
    <>
      <Steps now="link" />
      <LinkForm typed={typeof typed === "string" ? typed.slice(0, 300) : ""} />
    </>
  );
}
