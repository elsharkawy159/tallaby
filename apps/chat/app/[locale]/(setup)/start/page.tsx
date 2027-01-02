import type { Metadata } from "next";
import { CreditCard, Eye, ShieldCheck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { CHAT_TRIAL, listOwnSites } from "@workspace/chat-agent";
import { StepHead } from "@/components/setup/step-head";
import { Steps } from "@/components/setup/steps";
import { redirect } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth/session.server";
import { stepOf } from "@/lib/setup-step.lib";
import { LinkForm } from "./link-form.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("setup.link");
  return { title: t("title") };
}

const POINTS = [
  { key: "reads", icon: Eye },
  { key: "safe", icon: ShieldCheck },
  { key: "free", icon: CreditCard },
] as const;

/** The first step, or back to where they left. `new`: one more website; the server holds the plan's limit. */
export default async function StartPage({ searchParams }: PageProps<"/[locale]/start">) {
  const [site] = await listOwnSites(await requireUser());
  const { site: typed, new: another } = await searchParams;
  if (site && !another) return redirect({ href: stepOf(site), locale: await getLocale() });
  const t = await getTranslations("setup.link");
  return (
    <>
      <Steps now="link" />
      <StepHead title={t("title")} description={t("body")} />
      <div className="mx-auto flex w-full max-w-[560px] flex-col gap-5">
        <LinkForm typed={typeof typed === "string" ? typed.slice(0, 300) : ""} />
        <ul className="flex flex-col gap-3 px-1">
          {/* The trial line is for a first website only. */}
          {POINTS.filter(({ key }) => !site || key !== "free").map(({ key, icon: Icon }) => (
            <li key={key} className="flex items-start gap-3 text-[13px] leading-[1.8] text-(--s-muted)">
              <Icon aria-hidden className="mt-1 size-4 shrink-0 text-(--s-primary)" />
              {t(key, { days: CHAT_TRIAL.days, replies: CHAT_TRIAL.replies })}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
