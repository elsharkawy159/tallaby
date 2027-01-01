import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { AccountMenu } from "@/components/shell/account-menu.client";
import { Frame } from "@/components/shell/frame";
import { SingleFrame } from "@/components/shell/single-frame";
import { requireTeamHome } from "@/lib/auth/session.server";

/** Waits for the session: for everybody who doesn't work here these addresses don't exist (F-202d). */
export const instant = false;

export default async function TeamLayout({ children }: { children: React.ReactNode }) {
  const { member, partner } = await requireTeamHome();
  // Paused, or left: one page that says so, and no menu.
  if (member.status !== "active") return <SingleFrame wide>{children}</SingleFrame>;
  const [t, messages] = await Promise.all([getTranslations("team"), getMessages()]);
  return (
    <NextIntlClientProvider messages={messages}>
      <Frame role={member.role} header={<AccountMenu name={member.name} other={partner && { side: "partner", href: partner.href, label: t(partner.label) }} />}>
        {children}
      </Frame>
    </NextIntlClientProvider>
  );
}
