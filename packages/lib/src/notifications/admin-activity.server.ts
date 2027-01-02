import { adminNotifications, and, db, desc, eq, inArray, isNull, lt, or, partners, sellers, sql, stores, users } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import type { SQL } from "drizzle-orm";
import {
  ORDER_TYPES,
  SHOPPER_PRODUCTS,
  activityDay,
  isShopperProduct,
  plainTypesOf,
  type AdminProduct,
  type AdminTopic,
  type TodayCounts,
} from "./admin-activity.lib";
import { isNotificationId, type AdminNotificationType, type NotificationItem } from "./notifications.lib";

/**
 * Everything that happens, for the admin (ROADMAP.md F-215, migration 0267).
 * `admin_notifications` is server-only: the reads must stay behind the admin
 * app's session guard.
 */

// ---------------------------------------------------------------------------
// Sign-ins
// ---------------------------------------------------------------------------

/**
 * Notes that somebody signed in to a product: one row per person, product and
 * Cairo day. Only ids are stored. Never throws: a sign-in must not notice it.
 */
export async function recordProductSignIn(input: { product: AdminProduct; userId: string; storeId?: string | null }): Promise<void> {
  try {
    const { product, userId, storeId = null } = input;
    if (!isNotificationId(userId)) return;
    await db
      .insert(adminNotifications)
      .values({
        type: "product_sign_in",
        data: { product, userId },
        storeId,
        dedupeKey: `sign_in:${product}:${userId}:${activityDay()}`,
        // Shoppers never raise the unread number.
        readAt: isShopperProduct(product) ? sql`now()` : null,
      })
      .onConflictDoNothing({ target: adminNotifications.dedupeKey });
  } catch (error) {
    logServerError("admin", "sign-in was not noted", { product: input.product }, error);
  }
}

/**
 * `recordProductSignIn` once the answer is sent: pass `after` from "next/server".
 * Nothing in it can reach the sign-in, not even an `after` that refuses.
 */
export function noteSignIn(
  after: (task: () => Promise<void>) => void,
  product: AdminProduct,
  userId: string | null | undefined,
  storeId?: string | null,
): void {
  if (!userId) return;
  try {
    after(() => recordProductSignIn({ product, userId, storeId }));
  } catch (error) {
    logServerError("admin", "sign-in was not noted", { product }, error);
  }
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

const idOf = (data: Record<string, unknown>, key: string) => (isNotificationId(data[key]) ? (data[key] as string) : null);

/**
 * Adds what rows that hold only ids need to be read: the person's name and
 * whether they are a seller or a partner, and the store of a shopper. Two small
 * queries for a whole list. A deleted account has no name.
 */
export async function withActivityNames<T extends Pick<NotificationItem, "type" | "data" | "storeId">>(rows: T[]): Promise<T[]> {
  const personOf = (row: T) =>
    row.type === "product_sign_in" ? idOf(row.data, "userId") : row.type === "partner_joined" ? idOf(row.data, "partnerId") : null;
  const people = [...new Set(rows.map(personOf).filter((id) => id !== null))];
  if (people.length === 0) return rows;
  const shops = [...new Set(rows.flatMap((row) => (row.type === "product_sign_in" && row.storeId ? [row.storeId] : [])))];

  const [names, shopNames] = await Promise.all([
    db
      .select({ id: users.id, name: users.fullName, email: users.email, partnerId: partners.id, partnerName: partners.name, sellerId: sellers.id, sellerName: sql<string>`coalesce(nullif(${sellers.displayName}, ''), ${sellers.businessName})` })
      .from(users)
      .leftJoin(partners, eq(partners.id, users.id))
      .leftJoin(sellers, eq(sellers.id, users.id))
      .where(inArray(users.id, people)),
    shops.length ? db.select({ id: stores.id, name: stores.name }).from(stores).where(inArray(stores.id, shops)) : [],
  ]);
  const byId = new Map(names.map((person) => [person.id, person]));
  const shopById = new Map(shopNames.map((shop) => [shop.id, shop.name]));

  return rows.map((row) => {
    const id = personOf(row);
    if (!id) return row;
    const person = byId.get(id);
    const own = row.type === "partner_joined" ? person?.partnerName : null;
    return {
      ...row,
      data: {
        ...row.data,
        ...(person && {
          personName: own || person.name?.trim() || person.partnerName || person.sellerName || person.email || "",
          isSeller: person.sellerId !== null,
          isPartner: person.partnerId !== null,
        }),
        ...(row.storeId && shopById.has(row.storeId) && { storeName: shopById.get(row.storeId) }),
      },
    };
  });
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

export interface AdminActivityFilter {
  topic?: AdminTopic | null;
  product?: AdminProduct | null;
  unread?: boolean;
}

const product = sql`${adminNotifications.data}->>'product'`;
const isSignIn = eq(adminNotifications.type, "product_sign_in");
const isOrderRow = inArray(adminNotifications.type, [...ORDER_TYPES]);
/** A shopper's sign-in: in the list under its own topic, never in the bell. */
export const isShopperSignIn = and(isSignIn, inArray(product, [...SHOPPER_PRODUCTS]))!;

const plain = (match: Parameters<typeof plainTypesOf>[0]): SQL | undefined => {
  const types = plainTypesOf(match);
  return types.length ? inArray(adminNotifications.type, types) : undefined;
};

function topicWhere(topic: AdminTopic): SQL | undefined {
  if (topic === "orders") return isOrderRow;
  if (topic === "shoppers") return isShopperSignIn;
  if (topic === "sign_ins") return and(isSignIn, sql`${product} NOT IN ('stores', 'marketplace')`);
  return plain({ topic });
}

function productWhere(wanted: AdminProduct): SQL | undefined {
  const orders =
    wanted === "stores"
      ? and(isOrderRow, sql`${adminNotifications.storeId} IS NOT NULL`)
      : wanted === "marketplace"
        ? and(isOrderRow, isNull(adminNotifications.storeId))
        : undefined;
  return or(and(isSignIn, eq(product, wanted)), orders, plain({ product: wanted }));
}

const row = {
  id: adminNotifications.id,
  type: adminNotifications.type,
  data: adminNotifications.data,
  sellerId: adminNotifications.sellerId,
  storeId: adminNotifications.storeId,
  readAt: adminNotifications.readAt,
  createdAt: adminNotifications.createdAt,
};

export const ACTIVITY_PAGE_SIZE = 50;

/** One page of everything that happened, newest first. Shoppers show only when their topic or product is chosen. */
export async function listAdminActivity(filter: AdminActivityFilter, page: number) {
  const where = and(
    filter.topic ? topicWhere(filter.topic) : undefined,
    filter.product ? productWhere(filter.product) : undefined,
    !filter.topic && !filter.product ? sql`NOT (${isShopperSignIn})` : undefined,
    filter.unread ? isNull(adminNotifications.readAt) : undefined,
  );
  const [rows, [counted]] = await Promise.all([
    db
      .select(row)
      .from(adminNotifications)
      .where(where)
      .orderBy(desc(adminNotifications.createdAt), desc(adminNotifications.id))
      .limit(ACTIVITY_PAGE_SIZE)
      .offset((Math.max(1, page) - 1) * ACTIVITY_PAGE_SIZE),
    db.select({ total: sql<number>`count(*)::int` }).from(adminNotifications).where(where),
  ]);
  const items = await withActivityNames(rows.map((entry) => ({ ...entry, type: entry.type as AdminNotificationType })));
  return { items, total: counted?.total ?? 0 };
}

/**
 * New sellers, orders and partners since midnight in Cairo, from their rows
 * here: one short index range, whatever the size of `orders`.
 */
export async function countAdminToday(): Promise<TodayCounts> {
  const counted = (types: string[]) => sql<number>`(count(*) FILTER (WHERE ${inArray(adminNotifications.type, types)}))::int`;
  const [counts] = await db
    .select({ sellers: counted(["seller_created"]), orders: counted([...ORDER_TYPES]), partners: counted(["partner_joined"]) })
    .from(adminNotifications)
    .where(
      and(
        inArray(adminNotifications.type, ["seller_created", "partner_joined", ...ORDER_TYPES]),
        sql`${adminNotifications.createdAt} >= date_trunc('day', now() AT TIME ZONE 'Africa/Cairo') AT TIME ZONE 'Africa/Cairo'`,
      ),
    );
  return { sellers: counts?.sellers ?? 0, orders: counts?.orders ?? 0, partners: counts?.partners ?? 0 };
}

/** How long orders and sign-ins stay listed. The orders themselves, and every other kind of row, stay. */
export const ACTIVITY_KEEP_DAYS = 90;

/** Deletes old order and sign-in rows, a batch at a time: the two kinds that come in numbers. */
export async function cleanUpAdminActivity(limit = 5000): Promise<number> {
  const old = db
    .select({ id: adminNotifications.id })
    .from(adminNotifications)
    .where(
      and(
        inArray(adminNotifications.type, ["order_created", "product_sign_in"]),
        lt(adminNotifications.createdAt, sql`now() - make_interval(days => ${ACTIVITY_KEEP_DAYS})`),
      ),
    )
    .limit(limit);
  const gone = await db.delete(adminNotifications).where(inArray(adminNotifications.id, old)).returning({ id: adminNotifications.id });
  return gone.length;
}
