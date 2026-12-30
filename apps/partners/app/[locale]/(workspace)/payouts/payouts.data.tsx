import { Banknote, IdCard, ReceiptText, Wallet } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { PartnerWithdrawBlock } from "@workspace/lib/partners";
import { getPartnerPayouts, type Partner, type PartnerPayout, type PartnerPayouts } from "@workspace/lib/partners/server";
import { REFERRAL_MIN_PAYOUT_PIASTRES, toPiastres } from "@workspace/lib/referrals";
import { SUPPORT_WHATSAPP_URL } from "@workspace/lib/support/contact";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import { BalanceNotes } from "@/components/balance-notes";
import { ListRegion } from "@/components/list-link.client";
import { Button, Card, DataTable, EmptyState, Figure, Note, SectionCard, StatusBadge, type BadgeTone, type Column } from "@/components/ui";
import { formatDate, formatEgp } from "@/lib/i18n/format.lib";
import { programNumbers } from "@/lib/program.lib";
import { IdentityForm } from "./identity-form.client";
import { WithdrawForm } from "./withdraw-form.client";

/** The balance and what a withdrawal still needs, beside the one thing to do now, then every request so far. */
export async function PayoutsData({ partner }: { partner: Partner }) {
  const payouts = await getPartnerPayouts(partner.id, process.env.REVALIDATE_SECRET ?? "");
  const { identity, identityNeeded } = payouts;
  const sendsId = partner.status === "active" && identityNeeded && (identity.state === "missing" || identity.state === "rejected");
  const t = await getTranslations("payouts");
  return (
    <>
      <BalanceNotes available={payouts.available} forfeited={payouts.forfeited} />
      <div className="grid grid-cols-2 items-start gap-(--s-gap-page) max-[1020px]:grid-cols-1">
        <Balance payouts={payouts} suspended={partner.status !== "active"} />
        <ListRegion label={t(sendsId ? "identity.title" : "withdraw.title")}>{sendsId ? <Identity payouts={payouts} /> : <Withdraw payouts={payouts} suspended={partner.status !== "active"} />}</ListRegion>
      </div>
      <History rows={payouts.history} />
    </>
  );
}

const BADGES = { done: "success", needed: "warning", review: "info", refused: "danger", skipped: "muted" } as const satisfies Record<string, BadgeTone>;
type Check = { title: string; badge: keyof typeof BADGES; detail: React.ReactNode };

async function Balance({ payouts: { available, requested, identity, identityNeeded }, suspended }: { payouts: PartnerPayouts; suspended: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("payouts"), getLocale()]);
  const { minimum } = programNumbers(locale);
  const missing = REFERRAL_MIN_PAYOUT_PIASTRES - available;

  // A suspended partner has no ID form on the page, so nothing tells them to send one.
  const id: Omit<Check, "title"> =
    identity.state === "verified"
      ? { badge: "done", detail: t.rich("checks.verified", { name: () => <bdi>{identity.legalName}</bdi>, last4: () => <bdi dir="ltr">{identity.idLast4}</bdi> }) }
      : !identityNeeded
        ? { badge: "skipped", detail: t("checks.not_needed") }
        : { badge: ({ submitted: "review", rejected: "refused", missing: "needed" } as const)[identity.state], detail: suspended && identity.state !== "submitted" ? null : t(`checks.${identity.state}`) };
  const checks: Check[] = [
    { title: t("checks.minimum", { minimum }), badge: missing > 0 ? "needed" : "done", detail: missing > 0 ? t("checks.short", { amount: formatEgp(missing, locale) }) : t("checks.reached") },
    { title: t("checks.id"), ...id },
    { title: t("checks.request"), badge: requested > 0 ? "review" : "done", detail: requested > 0 ? t("checks.open", { amount: formatEgp(requested, locale) }) : t("checks.none") },
  ];

  return (
    <SectionCard icon={Wallet} tone="accent" title={t("available")}>
      <dl className="m-0 grid grid-cols-2 gap-3 text-[13px] text-(--s-muted)">
        <div className="@container min-w-0">
          <dt className="sr-only">{t("available")}</dt>
          <Figure>{formatEgp(available, locale)}</Figure>
        </div>
        {requested > 0 && (
          <div className="@container min-w-0">
            <dt>{t("requested")}</dt>
            <Figure>{formatEgp(requested, locale)}</Figure>
          </div>
        )}
      </dl>
      <div>
        <h3 className="mb-1 text-[13px] font-bold text-(--s-text)">{t("checks.title")}</h3>
        <ul className="m-0 flex list-none flex-col p-0">
          {checks.map(({ title, badge, detail }) => (
            <li key={title} className="flex items-start justify-between gap-3 border-b border-(--s-line-soft) py-2.5 text-[13px] last:border-b-0 last:pb-0">
              <span className="min-w-0">
                <b className="block font-semibold text-(--s-ink)">{title}</b>
                {detail && <span className="block text-xs leading-[1.7] [overflow-wrap:anywhere] text-(--s-subtle)">{detail}</span>}
              </span>
              <StatusBadge tone={BADGES[badge]}>{t(`checks.badges.${badge}`)}</StatusBadge>
            </li>
          ))}
        </ul>
      </div>
    </SectionCard>
  );
}

async function Identity({ payouts: { identity } }: { payouts: PartnerPayouts }) {
  const t = await getTranslations("payouts.identity");
  return (
    <SectionCard icon={IdCard} title={t("title")} description={t("body")}>
      {identity.state === "rejected" && (
        <Note tone="danger">
          <b className="block font-bold">{t("refused")}</b>
          {identity.reason && <span className="[overflow-wrap:anywhere]">{t.rich("reason", { reason: () => <bdi>{identity.reason}</bdi> })}</span>}
        </Note>
      )}
      <IdentityForm />
    </SectionCard>
  );
}

/** What to say instead of the form. The ID form itself takes this card's place while an ID is missing or refused. */
const WHY_NOT: Record<PartnerWithdrawBlock, "below_minimum" | "id_required" | "open_request" | "store_inactive"> = {
  below_minimum: "below_minimum",
  id_required: "id_required",
  id_pending: "id_required",
  id_rejected: "id_required",
  name_mismatch: "id_required",
  open_request: "open_request",
  // An active partner whose store account isn't.
  suspended: "store_inactive",
};

async function Withdraw({ payouts: { block, available, saved, savedKey, identity }, suspended }: { payouts: PartnerPayouts; suspended: boolean }) {
  const [t, tCommon, locale] = await Promise.all([getTranslations("payouts.withdraw"), getTranslations("common"), getLocale()]);
  const why = suspended ? "suspended" : block && WHY_NOT[block];
  return (
    <SectionCard icon={Banknote} title={t("title")} description={t("body")}>
      {why ? <Note>{t(why, { minimum: programNumbers(locale).minimum })}</Note> : <WithdrawForm amount={formatEgp(available, locale)} saved={saved} savedKey={savedKey} legalName={identity.state === "verified" ? identity.legalName : null} />}
      {why === "store_inactive" && (
        <Button asChild variant="outline" className="self-start">
          <a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon />
            {tCommon("contact")}
          </a>
        </Button>
      )}
    </SectionCard>
  );
}

const STATUS: Record<PartnerPayout["status"], BadgeTone> = { requested: "info", paid: "success", rejected: "danger" };

async function History({ rows }: { rows: PartnerPayout[] }) {
  const [t, tMethods, locale] = await Promise.all([getTranslations("payouts.history"), getTranslations("payouts.withdraw"), getLocale()]);
  const columns: Column<PartnerPayout>[] = [
    { key: "amount", header: t("amount"), phone: "title", className: "font-semibold whitespace-nowrap text-(--s-ink)", cell: (row) => formatEgp(toPiastres(row.amount), locale) },
    { key: "date", header: t("date"), phone: "half", className: "whitespace-nowrap", cell: (row) => formatDate(row.createdAt, locale) },
    {
      key: "account",
      header: t("account"),
      phone: "half",
      className: "[overflow-wrap:anywhere]",
      cell: (row) => (
        <>
          <span className="block">{tMethods(row.method)}</span>
          {row.destination && <bdi className="text-xs text-(--s-subtle)">{row.destination}</bdi>}
        </>
      ),
    },
    {
      key: "details",
      header: t("details"),
      phone: "wide",
      className: "[overflow-wrap:anywhere] min-[721px]:min-w-40",
      cell: (row) => {
        const text = row.status === "paid" ? row.reference : row.reason;
        return text ? <bdi>{text}</bdi> : null;
      },
    },
    { key: "status", header: t("status"), phone: "end", cell: (row) => <StatusBadge tone={STATUS[row.status]}>{t(row.status)}</StatusBadge> },
  ];
  return (
    <Card>
      <h2 className="p-(--s-pad-card) text-(length:--s-fs-section) leading-normal font-bold text-(--s-ink) max-[600px]:p-4">{t("title")}</h2>
      {rows.length === 0 ? <EmptyState icon={ReceiptText} title={t("empty")} description={t("emptyBody")} /> : <DataTable label={t("title")} columns={columns} rows={rows} />}
    </Card>
  );
}
