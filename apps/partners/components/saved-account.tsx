import { useTranslations } from "next-intl";
import type { SavedAccount } from "@workspace/lib/partners/server";

/** The saved payout account: how, whose, and the last digits only. */
export function SavedAccountText({ account: { method, holderName, masked } }: { account: SavedAccount }) {
  const t = useTranslations("payouts.withdraw");
  return (
    <div className="rounded-(--s-r-field) bg-(--s-tint) px-3.5 py-3 text-[13px] leading-[1.8] [overflow-wrap:anywhere] text-(--s-muted)">
      <b className="block font-semibold text-(--s-ink)">
        <bdi>{holderName}</bdi>
      </b>
      <span className="block">{t(method)}</span>
      <bdi>{masked}</bdi>
    </div>
  );
}
