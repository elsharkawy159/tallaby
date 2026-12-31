import { getLocale, getTranslations } from "next-intl/server";
import { listPartnerBells, PARTNERS_WHATSAPP_GROUP } from "@workspace/lib/partners/server";
import { Bell } from "@/components/bell/bell.client";
import { bellItems } from "@/components/bell/bell.lib";
import { InviteDialog } from "@/components/invite/invite-dialog.client";
import { inviteWays } from "@/components/invite/inviting.server";
import { AccountMenu } from "@/components/shell/account-menu.client";
import { EmployeeBanner } from "@/components/shell/employee-banner";
import { Frame } from "@/components/shell/frame";
import { SuspendedBanner } from "@/components/shell/suspended-banner";
import { findEmployee, worksHere } from "@/lib/auth/link-employee.server";
import { requirePartner } from "@/lib/auth/session.server";

/** Waits for the session, so nobody who isn't a partner is ever sent the menu or the group link. */
export const instant = false;

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const partner = await requirePartner();
  const [tBell, tTeam, locale, bells, member, works, ways] = await Promise.all([getTranslations("bell"), getTranslations("team"), getLocale(), listPartnerBells(partner.id), findEmployee(partner.id), worksHere(partner.id), inviteWays(partner)]);
  return (
    <Frame
      side="partner"
      header={
        <>
          {ways && <InviteDialog ways={ways} place="bar" />}
          <Bell initial={bellItems(bells, tBell, locale)} />
          <AccountMenu name={partner.name} groupUrl={PARTNERS_WHATSAPP_GROUP} other={member && { side: "team", href: "/team", label: tTeam("toTeam") }} />
        </>
      }
      banner={
        <>
          <SuspendedBanner partner={partner} />
          {works && <EmployeeBanner />}
        </>
      }
    >
      {children}
    </Frame>
  );
}
