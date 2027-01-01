"use server";

import type { MerchantItem } from "@/components/team-merchants/merchants-table";
import { fewTries } from "@/lib/own-action.server";
import { teamAction, type TeamActionError } from "@/lib/team-action.server";
import { merchantsView } from "@/lib/team-merchants-view.server";

type Answer = { error: null; rows: MerchantItem[]; total: number; page: number; pages: number } | { error: TeamActionError };
const tries = fewTries("team-merchants-search", 200);

/** Here and not in the page's address: a name, a phone or an email is somebody's. `team`: a manager's whole team. */
export async function searchTeamMerchants({ search, team, page }: { search: string; team?: boolean; page: number }): Promise<Answer> {
  return teamAction(
    "search merchants",
    "merchants.own",
    async (_, userId): Promise<Answer> => {
      const found = await merchantsView(userId, { search: String(search), whose: team === true ? "team" : undefined, page });
      return found ? { error: null, rows: found.rows, total: found.total, page: found.page, pages: found.pages } : { error: "not_allowed" };
    },
    tries,
  );
}
