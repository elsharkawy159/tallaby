"use server";

import { refresh } from "next/cache";
import { deleteOwnService, saveOwnService, setOwnServiceVisible } from "@workspace/lib/freelancers/server";
import type { FreelancerServiceInput } from "@workspace/lib/freelancers";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

/** `sent` is true when the save gave the team something to review. */
export async function saveService(id: string, input: FreelancerServiceInput): Promise<ActionResult<{ sent: boolean }>> {
  return ownAction("service save", (userId) => saveOwnService(userId, id, input));
}

export async function setServiceVisible(id: string, visible: boolean): Promise<ActionResult> {
  const result = await ownAction("service visibility", (userId) => setOwnServiceVisible(userId, id, visible === true));
  if (!result.error) refresh();
  return result;
}

export async function deleteService(id: string): Promise<ActionResult> {
  const result = await ownAction("service delete", (userId) => deleteOwnService(userId, id));
  if (!result.error) refresh();
  return result;
}
