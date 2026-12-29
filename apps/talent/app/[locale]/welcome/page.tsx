import type { Metadata } from "next";
import { ArrowLeft, BriefcaseBusiness, Search } from "lucide-react";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import { toPhoneCountry } from "@workspace/lib/sellers/phone";
import { AuthHeading } from "@/components/auth/auth-parts";
import { SingleFrame } from "@/components/shell/single-frame";
import { Card, IconTile } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireNewSide } from "@/lib/auth/session.server";
import { countryOptions } from "@/lib/countries.server";
import { readSide } from "@/lib/side.lib";
import { ClientForm } from "./client-form.client";
import { WelcomeForm } from "./welcome-form.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("welcome");
  return { title: t("title") };
}

type Props = { searchParams: Promise<{ as?: string | string[] }> };

/** Between a new account and the workspace: to work or to hire, then one short step. The other side can be added later. */
export default async function WelcomePage({ searchParams }: Props) {
  const side = await requireNewSide(readSide((await searchParams).as));
  const t = await getTranslations("welcome");
  return (
    <SingleFrame>
      {side === "work" ? <WorkStep /> : side === "hire" ? <HireStep /> : <Choice />}
      <p className="text-center text-xs text-pretty text-(--s-faint)">{t("sellerNote")}</p>
    </SingleFrame>
  );
}

const SIDES = [
  { side: "work", icon: BriefcaseBusiness },
  { side: "hire", icon: Search },
] as const;

async function Choice() {
  const t = await getTranslations("welcome");
  return (
    <>
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <ul className="flex flex-col gap-3">
        {SIDES.map(({ side, icon }) => (
          <li key={side}>
            <Card className="relative flex items-center gap-4 p-(--s-pad-card) transition-shadow duration-150 hover:shadow-(--s-shadow-hover) has-[a:focus-visible]:border-(--s-primary)">
              <IconTile icon={icon} tone={side === "work" ? "accent" : "primary"} className="size-12 rounded-2xl [&_svg]:size-5" />
              <div className="min-w-0 flex-1">
                <Link href={`/welcome?as=${side}`} className="text-base font-bold text-(--s-ink) outline-none after:absolute after:inset-0">
                  {t(`${side}.choice`)}
                </Link>
                <p className="text-[13px] leading-[1.7] text-pretty text-(--s-muted)">{t(`${side}.choiceBody`)}</p>
              </div>
              <ArrowLeft aria-hidden className="size-5 shrink-0 text-(--s-subtle) ltr:rotate-180" />
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}

async function WorkStep() {
  const [t, locale, requestHeaders] = await Promise.all([getTranslations("welcome.work"), getLocale(), headers()]);
  return (
    <>
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <Card className="p-(--s-pad-card) max-[600px]:p-4">
        <WelcomeForm countries={countryOptions(locale)} country={toPhoneCountry(getClientCountry(requestHeaders))} />
      </Card>
    </>
  );
}

async function HireStep() {
  const t = await getTranslations("welcome.hire");
  return (
    <>
      <AuthHeading title={t("title")} subtitle={t("subtitle")} />
      <Card className="p-(--s-pad-card) max-[600px]:p-4">
        <ClientForm />
      </Card>
    </>
  );
}
