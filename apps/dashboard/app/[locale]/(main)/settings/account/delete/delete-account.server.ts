"use server";

import { getLocale } from "next-intl/server";
import { applyInvalidation, invalidateStoreSite } from "@workspace/cache";
import {
  agentGrants,
  agentTokens,
  and,
  db,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  sellerAccountDeletionCodes,
  sellerAccountDeletions,
  sql,
  stores,
} from "@workspace/db";
import { getServiceClient } from "@workspace/db/supabase/service";
import { logServerError } from "@workspace/db/log";
import { parseIntegrationKey } from "@workspace/lib/integrations/server";
import { sendAccountDeletionCodeEmail } from "@workspace/lib/orders";
import { forgetInvitedMerchant } from "@workspace/lib/sales/server";
import { unpublishStoreSite } from "@workspace/lib/store-sites/server";
import { redirect } from "@/i18n/navigation";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { getVerifiedSessionUser } from "@/lib/auth/session.server";
import { createClient } from "@/supabase/server";
import {
  ACCOUNT_DELETION_DAYS,
  confirmAccountDeletionSchema,
  DELETION_CODE_MAX_ATTEMPTS,
  DELETION_CODE_SENDS_PER_HOUR,
  type ConfirmResult,
  type SendCodeResult,
} from "./delete-account.dto";
import {
  deletionCodeExpiry,
  deletionCodeMatches,
  deletionCodeState,
  deletionNoticeDate,
  deriveDeletionCodeKey,
  hashDeletionCode,
  isDeletionTableMissing,
  newDeletionCode,
} from "./delete-account.lib";

/**
 * Settings › Delete account (0207; Google Play's in-app account deletion).
 * The account is only the session's: no id ever comes from the client
 * (CLAUDE.md rule 5). Confirming soft-deletes at once: every live store goes
 * offline through the "Website live" switch's own function, assistant and API
 * keys stop, sign-in is blocked, and the request row records the purge date
 * (+30 days). Nothing is deleted and no money or order is touched: the purge
 * is a later, owner-approved step (CLAUDE.md rules 4 and 7).
 */

/** Blocks sign-in for about 100 years; an admin lifts it to cancel. */
const BAN_DURATION = "876000h";

class CodeClaimLost extends Error {}

type Account = { sellerId: string; userId: string; email: string };

async function sessionAccount(): Promise<Account | null> {
  try {
    const seller = await requireSeller({ verifiedSession: true });
    const user = await getVerifiedSessionUser();
    const email = user?.id === seller.userId ? user.email?.trim() : null;
    return email ? { sellerId: seller.sellerId, userId: seller.userId, email } : null;
  } catch (error) {
    if (isAccessError(error)) return null;
    throw error;
  }
}

const codeKey = () => deriveDeletionCodeKey(parseIntegrationKey());

async function pendingDeletion(sellerId: string) {
  const [row] = await db
    .select({ purgeAfter: sellerAccountDeletions.purgeAfter })
    .from(sellerAccountDeletions)
    .where(and(eq(sellerAccountDeletions.sellerId, sellerId), eq(sellerAccountDeletions.status, "pending")))
    .limit(1);
  return row ?? null;
}

/** Step 1: email a 6-digit code to the seller's own login email. At most 3 an hour. */
export async function sendAccountDeletionCode(): Promise<SendCodeResult> {
  const account = await sessionAccount();
  if (!account) return { success: false, error: "noEmail" };
  try {
    const key = codeKey();
    if (await pendingDeletion(account.sellerId)) return { success: false, error: "alreadyRequested" };

    const code = newDeletionCode();
    const codeId = await db.transaction(async (tx) => {
      // One send at a time per seller, so the hourly count holds.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`account-deletion-code:${account.sellerId}`}))`);
      const [count] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(sellerAccountDeletionCodes)
        .where(and(eq(sellerAccountDeletionCodes.sellerId, account.sellerId), sql`${sellerAccountDeletionCodes.createdAt} > now() - interval '1 hour'`));
      if ((count?.n ?? 0) >= DELETION_CODE_SENDS_PER_HOUR) return null;
      const [row] = await tx
        .insert(sellerAccountDeletionCodes)
        .values({
          sellerId: account.sellerId,
          codeHash: hashDeletionCode(key, account.sellerId, code),
          expiresAt: deletionCodeExpiry(new Date()).toISOString(),
        })
        .returning({ id: sellerAccountDeletionCodes.id });
      return row!.id;
    });
    if (!codeId) return { success: false, error: "rateLimited" };

    const sent = await sendAccountDeletionCodeEmail({ sellerId: account.sellerId, codeId, code, locale: await getLocale() });
    if (!sent.success) {
      await db.update(sellerAccountDeletionCodes).set({ usedAt: sql`now()` }).where(eq(sellerAccountDeletionCodes.id, codeId));
      return { success: false, error: "sendFailed" };
    }
    return { success: true, email: account.email };
  } catch (error) {
    if (isDeletionTableMissing(error)) return { success: false, error: "notAvailable" };
    logServerError("email", "account deletion code failed", { sellerId: account.sellerId }, error);
    return { success: false, error: "generic" };
  }
}

/**
 * Step 2: check the code, record the request, take the stores offline, stop
 * assistant keys, block sign-in, sign out everywhere and open the login page
 * with the purge date. A double submit (or a retry after a failed ban) finds
 * the pending request and only finishes the sign-out.
 */
export async function confirmAccountDeletion(input: unknown): Promise<ConfirmResult> {
  const parsed = confirmAccountDeletionSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalidInput" };
  const account = await sessionAccount();
  if (!account) return { success: false, error: "generic" };

  let purgeAfter: string;
  try {
    const key = codeKey();
    const now = new Date();
    const [code] = await db
      .select({
        id: sellerAccountDeletionCodes.id,
        codeHash: sellerAccountDeletionCodes.codeHash,
        expiresAt: sellerAccountDeletionCodes.expiresAt,
        attempts: sellerAccountDeletionCodes.attempts,
        usedAt: sellerAccountDeletionCodes.usedAt,
      })
      .from(sellerAccountDeletionCodes)
      .where(eq(sellerAccountDeletionCodes.sellerId, account.sellerId))
      .orderBy(desc(sellerAccountDeletionCodes.createdAt))
      .limit(1);
    if (!code) return { success: false, error: "noCode" };

    const matches = deletionCodeMatches(key, account.sellerId, parsed.data.code, code.codeHash);
    const state = deletionCodeState(code, now);
    if (state === "used") {
      // Already confirmed (double submit, or the sign-in block failed last time).
      const pending = matches ? await pendingDeletion(account.sellerId) : null;
      if (!pending) return { success: false, error: "noCode" };
      purgeAfter = pending.purgeAfter;
    } else if (state === "expired") {
      return { success: false, error: "noCode" };
    } else if (state === "locked") {
      return { success: false, error: "tooManyTries" };
    } else if (!matches) {
      const [row] = await db
        .update(sellerAccountDeletionCodes)
        .set({ attempts: sql`${sellerAccountDeletionCodes.attempts} + 1` })
        .where(and(eq(sellerAccountDeletionCodes.id, code.id), isNull(sellerAccountDeletionCodes.usedAt), lt(sellerAccountDeletionCodes.attempts, DELETION_CODE_MAX_ATTEMPTS)))
        .returning({ attempts: sellerAccountDeletionCodes.attempts });
      return { success: false, error: !row || row.attempts >= DELETION_CODE_MAX_ATTEMPTS ? "tooManyTries" : "wrongCode" };
    } else {
      const recorded = await recordDeletion(account, code.id).catch(async (error) => {
        if (!(error instanceof CodeClaimLost)) throw error;
        // Another submit used the code first; it recorded the request.
        const pending = await pendingDeletion(account.sellerId);
        return pending ? { purgeAfter: pending.purgeAfter, offline: [] } : null;
      });
      if (!recorded) return { success: false, error: "noCode" };
      purgeAfter = recorded.purgeAfter;
      for (const store of recorded.offline) {
        await applyInvalidation(invalidateStoreSite(account.sellerId, store.id, store.subdomain), {
          from: "dashboard",
          mode: "action",
        }).catch((error) => logServerError("publish", "account deletion: store cache not cleared", { storeId: store.id }, error));
      }
    }

    const { error: banError } = await getServiceClient().auth.admin.updateUserById(account.userId, { ban_duration: BAN_DURATION });
    if (banError) {
      // The request is recorded and the stores are offline; a retry with the same code finishes.
      logServerError("admin", "account deletion: sign-in block failed", { sellerId: account.sellerId }, banError);
      return { success: false, error: "generic" };
    }
  } catch (error) {
    if (isDeletionTableMissing(error)) return { success: false, error: "notAvailable" };
    logServerError("admin", "account deletion failed", { sellerId: account.sellerId }, error);
    return { success: false, error: "generic" };
  }

  try {
    const supabase = await createClient();
    await supabase.auth.signOut({ scope: "global" });
  } catch (error) {
    logServerError("admin", "account deletion: sign-out failed", { sellerId: account.sellerId }, error);
  }
  redirect({ href: `/login?deleted=${deletionNoticeDate(new Date(purgeAfter))}`, locale: await getLocale() });
}

/**
 * One transaction: use the code, take every live store offline with the
 * "Website live" switch's function, record the request (idempotent on the one
 * pending row per seller), revoke assistant and API keys, and empty what
 * invites of partners and of our sales team say about them.
 */
async function recordDeletion(account: Account, codeId: string) {
  return db.transaction(async (tx) => {
    const claimed = await tx
      .update(sellerAccountDeletionCodes)
      .set({ usedAt: sql`now()` })
      .where(
        and(
          eq(sellerAccountDeletionCodes.id, codeId),
          eq(sellerAccountDeletionCodes.sellerId, account.sellerId),
          isNull(sellerAccountDeletionCodes.usedAt),
          sql`${sellerAccountDeletionCodes.expiresAt} > now()`,
          lt(sellerAccountDeletionCodes.attempts, DELETION_CODE_MAX_ATTEMPTS),
        ),
      )
      .returning({ id: sellerAccountDeletionCodes.id });
    if (!claimed.length) throw new CodeClaimLost();

    const live = await tx
      .select({ id: stores.id, subdomain: stores.subdomain })
      .from(stores)
      .where(and(eq(stores.sellerId, account.sellerId), isNull(stores.deletedAt), isNotNull(stores.publishedRevisionId)));
    const offline: { id: string; subdomain: string }[] = [];
    for (const store of live) {
      const result = await unpublishStoreSite(account.sellerId, store.id, tx);
      if (result.success) offline.push(store);
    }

    const ids = offline.length
      ? sql`ARRAY[${sql.join(
          offline.map((store) => sql`${store.id}::uuid`),
          sql`, `,
        )}]::uuid[]`
      : sql`'{}'::uuid[]`;
    const rows = [
      ...((await tx.execute(sql`
        INSERT INTO seller_account_deletions (seller_id, email, purge_after, stores_unpublished)
        VALUES (${account.sellerId}::uuid, ${account.email.slice(0, 320)}, now() + make_interval(days => ${ACCOUNT_DELETION_DAYS}), ${ids})
        ON CONFLICT (seller_id) WHERE status = 'pending'
        DO UPDATE SET stores_unpublished = ARRAY(
          SELECT DISTINCT unnest(seller_account_deletions.stores_unpublished || EXCLUDED.stores_unpublished)
        )
        RETURNING purge_after
      `)) as Iterable<{ purge_after: string | Date }>),
    ];
    const purgeAfter = new Date(rows[0]!.purge_after).toISOString();

    const at = new Date().toISOString();
    const grants = await tx
      .update(agentGrants)
      .set({ revokedAt: at, revokedReason: "seller" })
      .where(and(eq(agentGrants.sellerId, account.sellerId), isNull(agentGrants.revokedAt)))
      .returning({ id: agentGrants.id });
    if (grants.length) {
      await tx
        .update(agentTokens)
        .set({ revokedAt: at })
        .where(and(inArray(agentTokens.grantId, grants.map((grant) => grant.id)), isNull(agentTokens.revokedAt)));
    }

    await forgetInvitedMerchant(tx, account.sellerId);
    return { purgeAfter, offline };
  });
}
