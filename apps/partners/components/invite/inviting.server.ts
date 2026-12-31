import { getTranslations } from "next-intl/server";
import type { Partner } from "@workspace/lib/partners/server";
import { partnerLinkUrl } from "@workspace/lib/referrals";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { isSwitchOnForRender } from "@workspace/lib/stores/switches/server";
import { findEmployee, worksHere } from "@/lib/auth/link-employee.server";
import type { Ways } from "./invite-dialog.client";

/** Whether this partner is offered inviting: null when they are, else why not. Who works here can't: `employee` has team pages to go to, `works_here` none yet. The rules decide again on every press. */
export async function invitingOff({ id, status }: Pick<Partner, "id" | "status">): Promise<"suspended" | "employee" | "works_here" | "closed" | null> {
  if (status !== "active") return "suspended";
  if (await worksHere(id)) return (await findEmployee(id)) ? "employee" : "works_here";
  return (await isSwitchOnForRender("partners_open")) ? null : "closed";
}

/** Whether they are offered Cancel for what they sent. Who works here keeps it: only new invites are the team's. */
export async function mayCancelInvites({ status }: Pick<Partner, "status">): Promise<boolean> {
  return status === "active" && (await isSwitchOnForRender("partners_open"));
}

/** What the window for inviting needs, or null when there is no window. */
export async function inviteWays(partner: Pick<Partner, "id" | "status" | "code">): Promise<Ways | null> {
  if (await invitingOff(partner)) return null;
  const url = partnerLinkUrl(partner.code, null, partnersOrigin());
  const [ar, en] = await Promise.all((["ar", "en"] as const).map((locale) => getTranslations({ locale, namespace: "invite.whatsapp" })));
  return { url, code: partner.code, messages: { ar: ar!("message", { url }), en: en!("message", { url }) } };
}
