import { daysUntilOffline } from "@workspace/lib/billing/order-grace";
import { date } from "@/components/admin-ui/format";
import { statusMeta, type PillTone } from "@/components/admin-ui/status";
import { TRIAL_SOON_DAYS, type SellerTrialStatus } from "../../sellers/seller-trial.lib";

/**
 * Whether shoppers can open a store and, when they can't, every reason why:
 * the same conditions the storefront checks (apps/ecommerce/lib/storefront.server.ts
 * and store-site/offline.server.ts). An offline store often has more than one,
 * and fixing the first alone would not bring it back.
 */
export type StoreOfflineCode =
  | "suspended"
  | "archived"
  | "seller_not_approved"
  | "trial_ended"
  | "never_published"
  | "switched_off";

export type StoreOfflineReason = { code: StoreOfflineCode; text: string };

export type StoreLiveInput = {
  /** stores.status */
  status: string;
  /** stores.site_status */
  siteStatus: string;
  /** sellers.status; undefined when it couldn't be read. */
  sellerStatus?: string | null;
  /** The seller's trial before a top-up; null when it couldn't be read. */
  trial: SellerTrialStatus | null;
  /** Who switched an unpublished site off, when known. */
  switchedOffBy?: "seller" | "admin" | null;
};

export type StoreLive = {
  live: boolean;
  /** Empty for a live store. */
  reasons: StoreOfflineReason[];
  /** One line under the badge: the reasons, or what could take a live store offline. */
  detail: string;
  tone: PillTone;
};

const SWITCHED_OFF = {
  seller: "Switched off by the seller",
  admin: "Switched off by Tallaby",
} as const;

export function storeLive(input: StoreLiveInput, at: Date = new Date()): StoreLive {
  const reasons: StoreOfflineReason[] = [];
  if (input.status === "suspended") reasons.push({ code: "suspended", text: "Suspended by Tallaby" });
  else if (input.status !== "active") reasons.push({ code: "archived", text: `Store is ${input.status}` });
  if (input.sellerStatus !== undefined && input.sellerStatus !== "approved") {
    reasons.push({
      code: "seller_not_approved",
      text: `Seller account is ${statusMeta("seller", input.sellerStatus ?? "pending").label.toLowerCase()}`,
    });
  }
  if (input.trial?.state === "offline") {
    reasons.push({ code: "trial_ended", text: `Trial ended ${date(input.trial.endsAt)} with no top-up` });
  }
  if (input.siteStatus === "draft") reasons.push({ code: "never_published", text: "Never published" });
  else if (input.siteStatus !== "published") {
    reasons.push({ code: "switched_off", text: input.switchedOffBy ? SWITCHED_OFF[input.switchedOffBy] : "Switched off" });
  }

  if (reasons.length === 0) return { live: true, reasons, detail: liveDetail(input.trial, at), tone: "success" };
  // Only a site the seller never finished is nobody's problem.
  const unfinished = reasons.length === 1 && reasons[0]!.code === "never_published";
  const off = reasons.every((reason) => reason.code === "never_published" || reason.code === "switched_off");
  return {
    live: false,
    reasons,
    detail: reasons.map((reason) => reason.text).join(". "),
    tone: unfinished ? "neutral" : off ? "warning" : "danger",
  };
}

function liveDetail(trial: SellerTrialStatus | null, at: Date): string {
  if (!trial) return "Shoppers can open it, unless the seller's trial ended (it could not be checked)";
  if (trial.state === "in_trial") return `Goes offline ${date(trial.endsAt)} without a top-up (${trialDaysText(trial, at)})`;
  if (trial.state === "in_review") return "Trial ended; a top-up in review keeps it online";
  return "Shoppers can open it";
}

/** "2 days left"; never "0 days" for a trial the server read as running. */
export function trialDaysText(trial: SellerTrialStatus, at: Date = new Date()): string {
  const days = trialDays(trial, at);
  return `${days} ${days === 1 ? "day" : "days"} left`;
}

const trialDays = (trial: SellerTrialStatus, at: Date) =>
  trial.endsAt ? Math.max(1, daysUntilOffline({ offlineAt: trial.endsAt }, at)) : 0;

/** The "days left" number of the seller page: how long the stores may stay online without a top-up. */
export function trialFact(trial: SellerTrialStatus | null, at: Date = new Date()): { value: string; hint: string; tone: PillTone } {
  if (!trial) return { value: "Unknown", hint: "The trial could not be checked", tone: "neutral" };
  switch (trial.state) {
    case "activated":
      return { value: "No limit", hint: "Topped up before, or on a paid plan", tone: "success" };
    case "in_review":
      return { value: "In review", hint: `Trial ended ${date(trial.endsAt)}; a top-up waits for review`, tone: "warning" };
    case "offline":
      return { value: "Ended", hint: `${date(trial.endsAt)}, no top-up. Every store is offline`, tone: "danger" };
    case "in_trial":
      return {
        value: trialDaysText(trial, at).replace(" left", ""),
        hint: `Stores go offline ${date(trial.endsAt)} without a top-up`,
        tone: trialDays(trial, at) <= TRIAL_SOON_DAYS ? "warning" : "primary",
      };
  }
}
