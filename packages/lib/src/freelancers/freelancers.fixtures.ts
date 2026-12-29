import { randomUUID } from "node:crypto";
import { db, eq, freelancers, freelancerServices, inArray, sellers, sql, stores, users } from "@workspace/db";
import { afterAll } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import { ratingScore, type FreelancerServiceInput } from "./freelancers.lib";
import { createFreelancer } from "./own.server";

/**
 * Test-only people and services for the Freelancers database suites. Import it
 * at the top of a test file: it removes everything it made after the last test.
 */
const made: string[] = [];

export const imageOf = (userId: string) => `${userId}/${randomUUID()}.webp`;

/** An account that is nothing else yet. */
export async function newPerson(): Promise<string> {
  const id = randomUUID();
  await createAuthUsers(id);
  await db.insert(users).values({ id, isGuest: false });
  made.push(id);
  return id;
}

/** Someone who may decide in Admin. */
export async function newAdmin(): Promise<string> {
  const id = await newPerson();
  await db.update(users).set({ role: "admin", isVerified: true }).where(eq(users.id, id));
  return id;
}

/** A freelancer who finished the first step. `photo: false` leaves the profile without one. */
export async function newFreelancer({ name = "Test Freelancer", photo = true }: { name?: string; photo?: boolean } = {}): Promise<string> {
  const id = await newPerson();
  const result = await createFreelancer(id, { displayName: name, jobTitle: "Media buyer", country: "EG", whatsapp: "01012345678" });
  if (!result.success) throw new Error(result.error);
  if (photo) await db.update(freelancers).set({ photoPath: imageOf(id) }).where(eq(freelancers.userId, id));
  return id;
}

/** A seller with one store, published at least once unless `published: false`. */
export async function newSeller({ published = true, name = "Test Store" }: { published?: boolean; name?: string } = {}): Promise<{ id: string; storeId: string }> {
  const id = await newPerson();
  const slug = `fl-${id.slice(0, 8)}`;
  await db.insert(sellers).values({ id, businessName: name, displayName: name, slug, subdomain: slug, supportEmail: "fl@example.test", status: "approved" });
  const [store] = await db.select({ id: stores.id }).from(stores).where(eq(stores.sellerId, id));
  await db
    .update(stores)
    .set({ name, firstPublishedAt: published ? new Date().toISOString() : null })
    .where(eq(stores.id, store!.id));
  return { id, storeId: store!.id };
}

export const serviceInput = (userId: string, change: Partial<FreelancerServiceInput> = {}): FreelancerServiceInput => ({
  title: "Meta ads for your store",
  category: "media_buying",
  description: "I run your ads on Meta, test the pictures and send you a report every week.",
  coverPath: imageOf(userId),
  galleryPaths: [],
  priceFrom: null,
  deliveryDays: null,
  revisions: null,
  faqs: [],
  currency: "EGP",
  isVisible: true,
  ...change,
});

/** A service sellers can see, straight in the table. Its ratings count for the freelancer too. */
export async function liveService(freelancerId: string, change: Partial<typeof freelancerServices.$inferInsert> = {}): Promise<string> {
  const [row] = await db
    .insert(freelancerServices)
    .values({
      freelancerId,
      title: "Meta ads for your store",
      category: "media_buying",
      description: "I run your ads on Meta, test the pictures and send you a report every week.",
      coverPath: imageOf(freelancerId),
      status: "approved",
      approvedAt: new Date().toISOString(),
      ratingScore: String(ratingScore(change.ratingCount ?? 0, change.ratingSum ?? 0)),
      ...change,
    })
    .returning({ id: freelancerServices.id });
  const { ratingCount = 0, ratingSum = 0 } = change;
  if (ratingCount) await db.update(freelancers).set({ ratingCount: sql`${freelancers.ratingCount} + ${ratingCount}`, ratingSum: sql`${freelancers.ratingSum} + ${ratingSum}` }).where(eq(freelancers.userId, freelancerId));
  return row!.id;
}

export const serviceRow = async (id: string) => (await db.select().from(freelancerServices).where(eq(freelancerServices.id, id)))[0]!;

afterAll(async () => {
  if (made.length === 0) return;
  await db.delete(freelancers).where(inArray(freelancers.userId, made));
  await db.delete(sellers).where(inArray(sellers.id, made));
  await db.delete(users).where(inArray(users.id, made));
}, 60_000);
