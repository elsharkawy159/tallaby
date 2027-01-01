import type { Metadata } from "next";
import { Hourglass, LockKeyhole } from "lucide-react";
import { headers } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import type { PartnerTerms } from "@workspace/lib/partners";
import { canJoinPartners } from "@workspace/lib/partners/server";
import { toPhoneCountry } from "@workspace/lib/sellers/phone";
import { SUPPORT_WHATSAPP_URL } from "@workspace/lib/support/contact";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { cn } from "@workspace/ui/lib/utils";
import { AuthHeading } from "@/components/auth/auth-parts";
import { SingleFrame } from "@/components/shell/single-frame";
import { Button, Card } from "@/components/ui";
import { requireJoining } from "@/lib/auth/session.server";
import { programNumbers } from "@/lib/program.lib";
import { JoinForm } from "./join-form.client";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("join"))("title") };
}

/** Between signing in and the dashboard: what is missing before someone is a partner, or why they can't be one now. */
export default async function JoinPage() {
  const { userId, partner } = await requireJoining();
  return (
    <SingleFrame>
      {partner?.status === "closed" ? <Closed /> : partner || (await canJoinPartners(userId)) ? <Join details={!partner || partner.needsDetails} terms={partner?.terms} /> : <NotOpen />}
    </SingleFrame>
  );
}

/** What a partner earns, then what can cost them money: that part stands out, as people accept only once. */
const TERMS = [
  { key: "earning", items: ["earn", "once", "link"], box: "bg-(--s-tint) marker:text-(--s-faint)" },
  { key: "payment", items: ["payout", "account", "fake", "close"], box: "bg-accent-soft marker:text-accent-ink" },
] as const;

/** `terms`: the ones an admin set for this person, who can have them before joining. Without them, the program's. */
async function Join({ details, terms }: { details: boolean; terms?: PartnerTerms }) {
  const [t, locale, requestHeaders] = await Promise.all([getTranslations("join"), getLocale(), headers()]);
  const numbers = programNumbers(locale, terms);
  return (
    <>
      <AuthHeading title={t("title")} subtitle={t(details ? "subtitle" : "subtitleTerms")} />
      <Card className="p-(--s-pad-card) max-[600px]:p-4">
        <JoinForm
          details={details}
          country={toPhoneCountry(getClientCountry(requestHeaders))}
          terms={
            <section aria-labelledby="join-terms" className="flex flex-col gap-2">
              <h2 id="join-terms" className="text-(length:--s-fs-md) font-bold text-(--s-text)">
                {t("termsTitle")}
              </h2>
              {TERMS.map(({ key, items, box }) => (
                <div key={key} className={cn("rounded-(--s-r-field) px-4 py-3 text-[13px] leading-[1.8] text-pretty text-(--s-body)", box)}>
                  <h3 className="mb-1 font-bold text-(--s-text)">{t(`terms.${key}`)}</h3>
                  <ul className="flex list-disc flex-col gap-1.5 ps-4">
                    {items.map((item) => (
                      <li key={item}>{t(`terms.${item}`, numbers)}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          }
        />
      </Card>
    </>
  );
}

const ContactButton = async () => (
  <Button asChild size="wide" variant="solid">
    <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
      <WhatsAppIcon fill="currentColor" />
      {(await getTranslations("common"))("contact")}
    </a>
  </Button>
);

async function Closed() {
  const t = await getTranslations("join.closed");
  return (
    <>
      <AuthHeading icon={LockKeyhole} tone="neutral" title={t("title")} subtitle={t("body")} />
      <ContactButton />
    </>
  );
}

async function NotOpen() {
  const t = await getTranslations("join.notOpen");
  return (
    <>
      <AuthHeading icon={Hourglass} tone="accent" title={t("title")} subtitle={t("body")} />
      <ContactButton />
    </>
  );
}
