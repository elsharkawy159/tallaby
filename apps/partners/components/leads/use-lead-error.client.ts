"use client";

import { useTranslations } from "next-intl";
import { LEADS_A_DAY } from "@workspace/lib/sales/leads";
import type { LeadError } from "@/actions/leads";

type Words = ReturnType<typeof useTranslations<"errors">>;

/** The words of a refusal: the leads' own first, then the team's, then the site's. `typing`: adding and editing have a limit for the day. */
export function useLeadError({ typing = false } = {}) {
  const [t, tTeam, tErrors] = [useTranslations("team.leads.errors"), useTranslations("team.invites.errors"), useTranslations("errors")];
  return (code: LeadError): string => {
    if (typing && code === "rate_limited") return t("tries_limit");
    const words = [t as unknown as Words, tTeam as unknown as Words, tErrors].find((some) => some.has(code as never));
    return words ? words(code as never, { leads: LEADS_A_DAY } as never) : tErrors("generic");
  };
}
