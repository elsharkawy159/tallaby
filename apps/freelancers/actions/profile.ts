"use server";

import { getLocale } from "next-intl/server";
import { refresh } from "next/cache";
import { createFreelancer, deleteOwnFreelancer, setOwnFreelancerPaused } from "@workspace/lib/freelancers/server";
import type { FreelancerWelcomeInput } from "@workspace/lib/freelancers";
import { redirect } from "@/i18n/navigation";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

export async function createProfile(input: FreelancerWelcomeInput): Promise<ActionResult> {
  const result = await ownAction("welcome", (userId) => createFreelancer(userId, input));
  return result.error ? result : redirect({ href: "/", locale: await getLocale() });
}

export async function setPaused(paused: boolean): Promise<ActionResult> {
  const result = await ownAction("pause", (userId) => setOwnFreelancerPaused(userId, paused));
  if (!result.error) refresh();
  return result;
}

/** Only the freelancer profile. The Tallaby account, and a store if there is one, stay. */
export async function deleteProfile(): Promise<ActionResult> {
  const result = await ownAction("profile delete", deleteOwnFreelancer);
  return result.error ? result : redirect({ href: "/welcome", locale: await getLocale() });
}
