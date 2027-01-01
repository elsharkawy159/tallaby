"use server";

import type { MerchantItem } from "@/components/team-merchants/merchants-table";
import { fewTries } from "@/lib/own-action.server";
import { teamAction, type TeamActionError } from "@/lib/team-action.server";
import { merchantsView } from "@/lib/team-merchants-view.server";

type Answer = { error: null; rows: MerchantItem[]; total: number; page: number; pages: number } | { error: TeamActionError };
const tries = fewTries("team-merchants-search", 200);

/** Here and not in the page's address: a name, a phone or an email is somebody's. `whose`: as in the address of the list it is searched from, a manager's whole team or one person. */
export async function searchTeamMerchants({ search, whose, page }: { search: string; whose?: string; page: number }): Promise<Answer> {
  return teamAction(
    "search merchants",
    "merchants.own",
    async (_, userId): Promise<Answer> => {
      const found = await merchantsView(userId, { search: String(search), whose, page });
      return found ? { error: null, rows: found.rows, total: found.total, page: found.page, pages: found.pages } : { error: "not_allowed" };
    },
    tries,
  );
}
