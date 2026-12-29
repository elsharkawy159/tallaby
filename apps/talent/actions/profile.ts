"use server";

import { getLocale } from "next-intl/server";
import { refresh } from "next/cache";
import { createFreelancer, deleteOwnFreelancer, saveFreelancerProfile, setOwnFreelancerPaused } from "@workspace/lib/freelancers/server";
import type { FreelancerProfileInput, FreelancerWelcomeInput } from "@workspace/lib/freelancers";
import { redirect } from "@/i18n/navigation";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";
import { rememberSide } from "@/lib/side.server";

export async function createProfile(input: FreelancerWelcomeInput): Promise<ActionResult> {
  const result = await ownAction("welcome", (userId) => createFreelancer(userId, input));
  if (result.error) return result;
  await rememberSide("work");
  return redirect({ href: "/dashboard", locale: await getLocale() });
}

/** Sellers see it at once. The menu shows the name and photo, so the page refreshes. */
export async function saveProfile(input: FreelancerProfileInput): Promise<ActionResult> {
  const result = await ownAction("profile save", (userId) => saveFreelancerProfile(userId, input));
  if (!result.error) refresh();
  return result;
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
