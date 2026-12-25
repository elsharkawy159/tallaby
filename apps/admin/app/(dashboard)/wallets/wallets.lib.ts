import { statusMeta } from "@/components/admin-ui/status";
import type { WalletPayoutStatus, WalletStatus, WalletTopUpStatus } from "./wallets.types";

const PAYOUT_STATUSES: WalletPayoutStatus[] = ["pending", "approved", "processing", "completed", "rejected", "cancelled", "failed"];
const TOP_UP_STATUSES: WalletTopUpStatus[] = ["pending", "processing", "succeeded", "failed", "cancelled"];
const WALLET_STATUSES: WalletStatus[] = ["active", "frozen", "closed"];

export const PAYOUT_STATUS_OPTIONS = PAYOUT_STATUSES.map((value) => ({ value, label: statusMeta("payout", value).label }));
export const TOP_UP_STATUS_OPTIONS = TOP_UP_STATUSES.map((value) => ({ value, label: statusMeta("topUp", value).label }));
export const WALLET_STATUS_OPTIONS = WALLET_STATUSES.map((value) => ({ value, label: statusMeta("wallet", value).label }));

/** Who a request or a wallet belongs to, for a dialog. */
export const walletOwner = (row: { userName: string | null; userEmail: string | null }) =>
  row.userName ?? row.userEmail ?? "this customer";

/** Renders the free-form destination jsonb without assuming a fixed shape. */
export function describeDestination(destination: unknown): string {
  if (!destination || typeof destination !== "object") return "—";

  const record = destination as Record<string, unknown>;
  const parts = [record.accountName, record.accountNumber]
    .filter((part): part is string => typeof part === "string" && part.length > 0);

  return parts.length > 0 ? parts.join(" · ") : "—";
}
