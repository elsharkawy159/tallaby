import { and, db, eq, freelancerPortfolioItems, freelancers, freelancerServices, isNull, sql } from "@workspace/db";
import { serviceContentOf, type ServiceContent } from "./freelancers.lib";
import { removeFreelancerImages } from "./images.server";

/**
 * Changes to one freelancer's rows run one after another (F-182): their own
 * saves and Admin's decisions take the same lock, so neither overwrites the
 * other and the limits hold under a double tap.
 */

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type ServiceRow = typeof freelancerServices.$inferSelect;
export type WorkRow = typeof freelancerPortfolioItems.$inferSelect;

/** Runs `work` alone for this freelancer, then deletes the files it left without a use. */
export async function locked<T>(userId: string, work: (tx: Tx, dropped: (paths: (string | null)[]) => void) => Promise<T>): Promise<T> {
  const candidates = new Set<string>();
  const { result, unused } = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`freelancers:${userId}`}, 0))`);
    const result = await work(tx, (paths) => paths.forEach((path) => path && candidates.add(path)));
    if (candidates.size === 0) return { result, unused: [] };
    const used = await usedImages(tx, userId);
    return { result, unused: [...candidates].filter((path) => !used.has(path)) };
  });
  await removeFreelancerImages(unused);
  return result;
}

/** Every picture the freelancer's profile, services (live and waiting text) and works still show. */
async function usedImages(tx: Tx, userId: string): Promise<Set<string>> {
  const [me] = await tx.select({ photo: freelancers.photoPath, cover: freelancers.coverPath }).from(freelancers).where(eq(freelancers.userId, userId));
  const services = await tx.select().from(freelancerServices).where(ownServices(userId));
  const works = await tx.select().from(freelancerPortfolioItems).where(eq(freelancerPortfolioItems.freelancerId, userId));
  return new Set([me?.photo, me?.cover, ...services.flatMap(serviceImages), ...works.flatMap(workImages)].filter((path): path is string => Boolean(path)));
}

/** An edit of a live service that waits for Admin or was rejected. */
export const waitingContent = (row: ServiceRow) => (row.pendingChanges ? serviceContentOf(row.pendingChanges as ServiceContent) : null);
export const serviceImages = (row: ServiceRow) => [row.coverPath, ...row.galleryPaths, waitingContent(row)?.coverPath ?? null, ...(waitingContent(row)?.galleryPaths ?? [])];
export const workImages = (row: WorkRow) => [row.coverPath, ...row.imagePaths];
export const ownServices = (userId: string) => and(eq(freelancerServices.freelancerId, userId), isNull(freelancerServices.deletedAt));
