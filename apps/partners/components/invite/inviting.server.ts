import { getTranslations } from "next-intl/server";
import type { Partner } from "@workspace/lib/partners/server";
import { referralShareUrl } from "@workspace/lib/referrals";
import { isSwitchOnForRender } from "@workspace/lib/stores/switches/server";
import type { Ways } from "./invite-dialog.client";

/** Whether this partner is offered inviting: null when they are, else why not. The rules decide again on every press. */
export async function invitingOff({ status }: Pick<Partner, "status">): Promise<"suspended" | "closed" | null> {
  if (status !== "active") return "suspended";
  return (await isSwitchOnForRender("partners_open")) ? null : "closed";
}

/** What the window for inviting needs, or null when there is no window. */
export async function inviteWays(partner: Pick<Partner, "status" | "code">): Promise<Ways | null> {
  if (await invitingOff(partner)) return null;
  const url = referralShareUrl(partner.code);
  const [ar, en] = await Promise.all((["ar", "en"] as const).map((locale) => getTranslations({ locale, namespace: "invite.whatsapp" })));
  return { url, code: partner.code, messages: { ar: ar!("message", { url }), en: en!("message", { url }) } };
}
