"use server";

import { refresh } from "next/cache";
import { deleteOwnWork, saveOwnWork } from "@workspace/lib/freelancers/server";
import type { FreelancerWorkInput } from "@workspace/lib/freelancers";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

export async function saveWork(id: string, input: FreelancerWorkInput): Promise<ActionResult> {
  return ownAction("work save", (userId) => saveOwnWork(userId, id, input));
}

export async function deleteWork(id: string): Promise<ActionResult> {
  const result = await ownAction("work delete", (userId) => deleteOwnWork(userId, id));
  if (!result.error) refresh();
  return result;
}
