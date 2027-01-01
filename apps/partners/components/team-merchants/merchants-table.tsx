import { useLocale, useTranslations } from "next-intl";
import { planName } from "@workspace/lib/plans";
import type { SalesMerchant, SalesMerchantPayment, SalesMerchantStage } from "@workspace/lib/sales";
import { CONTACT_WAYS } from "@/components/leads/contact-ways.lib";
import { contactLinks } from "@/components/leads/leads.lib";
import { MerchantName } from "@/components/merchant-parts";
import { Button, DataTable, StatusBadge, type BadgeTone, type Column } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/i18n/format.lib";

/** A merchant as the browser gets it: no id. `owner` is the name of the employee who has them, in a manager's list of the team, which has no contact. */
export type MerchantItem = Omit<SalesMerchant, "merchantId" | "owner" | "contact"> & { owner?: string; contact: { phone: string | null; phoneKey: string | null; email: string | null } | null };

/** The text says it, the colour only helps. */
const STAGE_TONES: Record<SalesMerchantStage, BadgeTone> = { no_store: "muted", trial: "info", no_payment: "warning", paying: "success" };
const PAYMENT_COLORS: Partial<Record<SalesMerchantPayment, string>> = { none: "text-(--s-muted)", below: "text-(--s-muted)", counted: "font-semibold text-(--s-ink)" };
const SUB = "block text-xs text-(--s-subtle)";

/** An employee's merchants in a table, a short card each on a phone; with `team` those of a manager's people. The list and the search show the same. */
export function TeamMerchantsTable({ rows, team = false }: { rows: MerchantItem[]; team?: boolean }) {
  const t = useTranslations("team.merchants");
  const tStages = useTranslations("stages");
  const tIndustries = useTranslations("team.invites.industries");
  const locale = useLocale();
  const columns: Column<MerchantItem>[] = [
    {
      key: "name",
      header: t("columns.name"),
      phone: "title",
      cell: ({ name, deleted, industry, leadId }) => (
        <>
          {deleted ? <span className="font-semibold text-(--s-muted)">{t("deleted")}</span> : <MerchantName name={name} />}
          {industry && <span className={SUB}>{tIndustries(industry)}</span>}
          {leadId && (
            <Link href={`/team/leads/${leadId}`} aria-label={t("leadOf", { name: name || tStages("unnamed") })} className="inline-flex min-h-8 items-center text-xs font-semibold text-(--s-link)">
              {t("lead")}
            </Link>
          )}
        </>
      ),
    },
    { key: "stage", header: t("columns.stage"), phone: "end", cell: ({ stage }) => stage && <StatusBadge tone={STAGE_TONES[stage]}>{t(`stages.${stage}`)}</StatusBadge> },
    team
      ? { key: "owner", header: t("columns.owner"), phone: "wide", cell: ({ owner }) => owner && <bdi className="[overflow-wrap:anywhere]">{owner}</bdi> }
      : { key: "contact", header: t("columns.contact"), phone: "wide", cell: (merchant) => merchant.contact && <ContactCell name={merchant.name} contact={merchant.contact} /> },
    {
      key: "payment",
      header: t("columns.payment"),
      phone: "half",
      // Of a deleted account only a first payment that was saved is still known.
      cell: ({ deleted, payment, paidAt, paidWith }) =>
        deleted && payment === "none" ? null : (
          <>
            <span className={PAYMENT_COLORS[payment]}>{t(`${team ? "teamPayments" : "payments"}.${payment}`)}</span>
            {paidAt && <span className={SUB}>{formatDate(paidAt, locale)}</span>}
            {paidWith && <span className={SUB}>{t(`paidWith.${paidWith}`)}</span>}
          </>
        ),
    },
    {
      key: "store",
      header: t("columns.store"),
      phone: "half",
      cell: ({ deleted, products, orders, plan, published }) =>
        deleted ? null : (
          <>
            <span className="block">{t("products", { count: products })}</span>
            <span className="block">{t("orders", { count: orders })}</span>
            <span className={`${SUB} whitespace-nowrap`}>
              {t(published ? "published" : "notPublished")} · <bdi>{planName(plan)}</bdi>
            </span>
          </>
        ),
    },
    {
      key: "registered",
      header: t("columns.registered"),
      phone: "half",
      cell: ({ registeredAt, source }) => (
        <>
          <span className="whitespace-nowrap">{formatDate(registeredAt, locale)}</span>
          <span className={SUB}>{t(`sources.${source}`)}</span>
        </>
      ),
    },
    { key: "activity", header: t("columns.activity"), phone: "half", className: "min-[721px]:whitespace-nowrap", cell: ({ lastActivityAt }) => lastActivityAt && formatDate(lastActivityAt, locale) },
  ];
  return <DataTable label={t("title")} columns={columns} rows={rows} />;
}

/** The number and the address, and what opens each app. */
function ContactCell({ name, contact }: { name: string; contact: NonNullable<MerchantItem["contact"]> }) {
  const t = useTranslations("team.leads.contact");
  const tStages = useTranslations("stages");
  const links = contactLinks(contact);
  return (
    <div className="flex flex-col gap-1.5 min-[721px]:min-w-44">
      <div>
        {contact.phone && (
          <bdi dir="ltr" className="block w-fit whitespace-nowrap">
            {contact.phone}
          </bdi>
        )}
        {contact.email && (
          <bdi dir="ltr" className="block w-fit max-w-full text-xs text-(--s-subtle) [overflow-wrap:anywhere]">
            {contact.email}
          </bdi>
        )}
      </div>
      <div className="flex gap-1.5">
        {CONTACT_WAYS.filter(({ kind }) => links[kind]).map(({ kind, icon: Icon, label, to }) => (
          <Button key={kind} asChild variant="mini" size="sm" className="max-[720px]:flex-1 min-[721px]:size-8 min-[721px]:px-0">
            <a href={links[kind]!} aria-label={t(to, { name: name || tStages("unnamed") })} title={t(label)} {...(kind === "whatsapp" && { target: "_blank", rel: "noopener noreferrer" })}>
              <Icon aria-hidden />
              <span className="min-[721px]:hidden">{t(label)}</span>
            </a>
          </Button>
        ))}
      </div>
    </div>
  );
}
