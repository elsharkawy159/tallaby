"use server";

import { headers } from "next/headers";
import { stopFrom, type StopAnswer } from "@/lib/invites/stop-invites.server";

/** The button of the "Don't email me again" page. */
export async function stopInviteEmails(token: string): Promise<StopAnswer> {
  return stopFrom(token, await headers());
}
