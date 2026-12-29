"use server";

import { getLocale } from "next-intl/server";
import { refresh } from "next/cache";
import type { TalentClientInput, TalentSavedKind } from "@workspace/lib/freelancers";
import { deleteTalentClient, saveTalentClient, setTalentSaved } from "@workspace/lib/freelancers/server";
import { redirect } from "@/i18n/navigation";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";
import { readSide, type Side } from "@/lib/side.lib";
import { rememberSide } from "@/lib/side.server";

const toOverview = async () => redirect({ href: "/dashboard", locale: await getLocale() });

/** The one step for people who hire. */
export async function startHiring(input: TalentClientInput): Promise<ActionResult> {
  const result = await ownAction("client start", (userId) => saveTalentClient(userId, input));
  if (result.error) return result;
  await rememberSide("hire");
  return toOverview();
}

export async function saveClientName(input: TalentClientInput): Promise<ActionResult> {
  const result = await ownAction("client save", (userId) => saveTalentClient(userId, input));
  if (!result.error) refresh();
  return result;
}

/** The name and the saved list. The Tallaby account, a freelancer profile and a store stay. */
export async function stopHiring(): Promise<ActionResult> {
  const result = await ownAction("client delete", deleteTalentClient);
  return result.error ? result : toOverview();
}

export async function setSaved(input: { kind: TalentSavedKind; id: string; saved: boolean }): Promise<ActionResult> {
  return ownAction("save for later", (userId) => setTalentSaved(userId, input));
}

/** Which side the workspace shows. It gives no access: each page checks for itself. */
export async function switchSide(side: Side): Promise<void> {
  const picked = readSide(side);
  if (picked) await rememberSide(picked);
  await toOverview();
}
