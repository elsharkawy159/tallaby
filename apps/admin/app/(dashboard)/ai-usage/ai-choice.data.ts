import { unstable_rethrow } from "next/navigation";
import { isClaudeModel, readAiChoice, type AiChoice } from "@workspace/ai";
import { aiUsageLogs, db, desc, eq } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SettingChange } from "@/components/admin-ui";
import { canManageSettings, getCurrentAdminUser } from "@/lib/auth/admin-auth";
import { lastSettingChange } from "../_lib/last-change.server";
import { backupIsAnswering } from "./ai-usage.lib";

export interface AiChoiceState {
  choice: AiChoice;
  canChange: boolean;
  lastChange: SettingChange | null | undefined;
  /** The newest successful AI call of any seller. */
  lastAnswer: { model: string; at: string } | null;
  /** The other AI gave that answer, after the change had time to reach every server. */
  onBackup: boolean;
}

/** Which AI answers sellers, read fresh. Null when it can't be read. */
export async function getAiChoiceState(): Promise<AiChoiceState | null> {
  try {
    await getCurrentAdminUser();
    const choice = await readAiChoice();
    const [row] = await db
      .select({ model: aiUsageLogs.model, at: aiUsageLogs.createdAt })
      .from(aiUsageLogs)
      .where(eq(aiUsageLogs.status, "ok"))
      .orderBy(desc(aiUsageLogs.createdAt))
      .limit(1);
    const lastAnswer = row ? { model: row.model, at: new Date(row.at).toISOString() } : null;
    const lastChange = await lastSettingChange("set_ai_model");
    return {
      choice,
      canChange: await canManageSettings(),
      lastChange,
      lastAnswer,
      onBackup: lastAnswer !== null && backupIsAnswering(choice, isClaudeModel(lastAnswer.model), lastAnswer.at, lastChange?.at ?? null),
    };
  } catch (error) {
    unstable_rethrow(error);
    logServerError("admin", "AI choice read failed", {}, error);
    return null;
  }
}
