/**
 * Admin › AI usage: which AI answers sellers (docs/ai.md §6). The choice is two
 * rows of `platform_switches` that `@workspace/ai` reads. Re-checks the admin
 * and is logged in admin_audit_log.
 */
import { db, inArray, platformSwitches } from "@workspace/db";
import type { PlatformSwitchKey } from "../stores/platform-switches.lib";
import { AdminActorError, assertAdminActor, writeAdminAudit, type Queryable } from "./guard.server";

/** Written in this order every time, so two admins switching at once can't lock each other out. */
const AI_SWITCHES = ["ai_claude", "ai_claude_sonnet"] as const satisfies readonly PlatformSwitchKey[];

export type AiSwitches = Record<(typeof AI_SWITCHES)[number], boolean>;

export async function setAiSwitches(
  actorId: string,
  switches: AiSwitches,
  q: Queryable = db,
): Promise<{ success: true } | { success: false; error: "not_admin" }> {
  try {
    return await q.transaction(async (tx) => {
      await assertAdminActor(tx, actorId);
      const rows = await tx
        .select({ key: platformSwitches.key, enabled: platformSwitches.enabled })
        .from(platformSwitches)
        .where(inArray(platformSwitches.key, [...AI_SWITCHES]));
      const changedAt = new Date().toISOString();
      for (const key of AI_SWITCHES) {
        const values = { enabled: switches[key], changedAt, changedBy: actorId };
        await tx.insert(platformSwitches).values({ key, ...values }).onConflictDoUpdate({ target: platformSwitches.key, set: values });
      }
      await writeAdminAudit(tx, {
        actorId,
        sellerId: null,
        targetType: "platform_switch",
        targetId: "ai_claude",
        action: "set_ai_model",
        before: Object.fromEntries(AI_SWITCHES.map((key) => [key, rows.find((row) => row.key === key)?.enabled ?? false])),
        after: { ai_claude: switches.ai_claude, ai_claude_sonnet: switches.ai_claude_sonnet },
        reason: "Changed in Admin › AI usage",
      });
      return { success: true } as const;
    });
  } catch (error) {
    if (error instanceof AdminActorError) return { success: false, error: "not_admin" };
    throw error;
  }
}
