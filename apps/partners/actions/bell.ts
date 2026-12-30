"use server";

import { getLocale, getTranslations } from "next-intl/server";
import { listPartnerBells, markPartnerBellsRead } from "@workspace/lib/partners/server";
import { bellItems, type BellItem } from "@/components/bell/bell.lib";
import { ownAction, type OwnActionError } from "@/lib/own-action.server";

/** The newest notifications, as they were before this marks them read. */
export async function openBell(): Promise<{ error: null; items: BellItem[] } | { error: OwnActionError }> {
  return ownAction(
    "bell",
    async (partnerId) => {
      const [t, locale] = await Promise.all([getTranslations("bell"), getLocale()]);
      const items = bellItems(await listPartnerBells(partnerId), t, locale);
      if (items.some(({ read }) => !read)) await markPartnerBellsRead(partnerId);
      return { error: null, items };
    },
    { whenSuspended: "allow" },
  );
}
