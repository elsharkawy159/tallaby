import { and, count, db, desc, eq, inArray, isNull, talentNotifications, talentPreferences } from "@workspace/db";
import { TALENT_BELLS, type TalentBell, type TalentBellData } from "./chat.lib";
import type { Tx } from "./lock.server";

/**
 * The bell on talent.tallaby.com, and the one email switch (ROADMAP.md F-189e,
 * 0230). Server-only. `userId` always comes from the SESSION. Messages have
 * their own count (`countUnreadChats`), so they never ring here.
 */

/** Rings once per `key`, in the same transaction as the change it tells about. */
export async function ringTalentBell(tx: Tx, userId: string, type: TalentBell, key: string, data: TalentBellData): Promise<void> {
  await tx
    .insert(talentNotifications)
    .values({ userId, type, data, dedupeKey: `${type}:${key}` })
    .onConflictDoNothing();
}

export type TalentNotification = { id: string; type: TalentBell; data: TalentBellData; read: boolean; createdAt: string };

const BELL_PAGE = 100;

export async function listTalentNotifications(userId: string): Promise<TalentNotification[]> {
  const rows = await db
    .select()
    .from(talentNotifications)
    .where(and(eq(talentNotifications.userId, userId), inArray(talentNotifications.type, [...TALENT_BELLS])))
    .orderBy(desc(talentNotifications.createdAt), talentNotifications.id)
    .limit(BELL_PAGE);
  return rows.map(({ id, type, data, readAt, createdAt }) => ({ id, type: type as TalentBell, data: data as TalentBellData, read: readAt !== null, createdAt }));
}

export async function countTalentNotifications(userId: string): Promise<number> {
  const [row] = await db.select({ count: count() }).from(talentNotifications).where(and(eq(talentNotifications.userId, userId), isNull(talentNotifications.readAt)));
  return row?.count ?? 0;
}

/** Opening the list reads all of it. */
export async function readTalentNotifications(userId: string): Promise<void> {
  await db.update(talentNotifications).set({ readAt: new Date().toISOString() }).where(and(eq(talentNotifications.userId, userId), isNull(talentNotifications.readAt)));
}

export async function wantsMessageEmails(userId: string): Promise<boolean> {
  const [row] = await db.select({ on: talentPreferences.messageEmails }).from(talentPreferences).where(eq(talentPreferences.userId, userId));
  return row?.on ?? true;
}

export async function setMessageEmails(userId: string, on: boolean): Promise<void> {
  const set = { messageEmails: on, updatedAt: new Date().toISOString() };
  await db.insert(talentPreferences).values({ userId, ...set }).onConflictDoUpdate({ target: talentPreferences.userId, set });
}
