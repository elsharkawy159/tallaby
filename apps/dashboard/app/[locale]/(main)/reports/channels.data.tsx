import { getTranslations } from "next-intl/server";
import { Globe, Hand, Link2, Mail, Megaphone, MousePointerClick, Search, Share2, ShoppingBag, Store, type LucideIcon } from "lucide-react";
import { EmptyState, Note, SellerButton } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { channelRows, type ChannelDetail, type ReportChannel } from "./report-channels.lib";
import { ReportCard, type ReportContext } from "./report-page";
import { SAMPLE_CHANNELS } from "./report-samples.lib";
import { ShareList } from "./report-parts";
import { getSalesByChannel } from "./reports.server";

const ICONS: Record<ReportChannel, LucideIcon> = {
  direct: MousePointerClick,
  social: Share2,
  ads: Megaphone,
  search: Search,
  email: Mail,
  otherSites: Globe,
  souq: Store,
  manual: Hand,
};

/** Reports › Sales channels (ROADMAP.md F-197): where the period's orders came from. */
export async function ChannelsReport({ context }: { context: ReportContext }) {
  const { store, sellerId, period, currency, format, sample } = context;
  const [t, tPlatform, tFrom, raw] = await Promise.all([
    getTranslations("reports"),
    getTranslations("home.sources.platforms"),
    getTranslations("orders.cameFrom"),
    sample ? SAMPLE_CHANNELS : getSalesByChannel(sellerId, store.id, period, currency),
  ]);
  const rows = channelRows(raw ?? []);
  // `kind` says which list the label is a key of; the rest is a site's own name.
  const detailLabel = (detail: ChannelDetail) =>
    detail.kind === "platform" ? tPlatform(detail.label as "google") : detail.kind === "cameFrom" ? tFrom(detail.label as "phone") : <bdi>{detail.label}</bdi>;

  return (
    <>
      <ReportCard id="channels-title" title={t("channels.title")} description={t("channels.description")}>
        {rows.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title={t("channels.emptyTitle")}
            description={t("channels.emptyDescription")}
            action={
              <SellerButton asChild size="sm" variant="outline">
                <Link href={`/stores/${store.id}/settings#social`}>
                  <Link2 aria-hidden />
                  {t("channels.emptyAction")}
                </Link>
              </SellerButton>
            }
          />
        ) : (
          <ShareList
            format={format}
            shareText={(value) => t("share", { value })}
            rows={rows.map((row) => ({
              key: row.channel,
              icon: ICONS[row.channel],
              label: t(`channels.names.${row.channel}`),
              description: t("orderCount", { count: row.orders }),
              piastres: row.revenuePiastres,
              share: row.share,
              children: row.details.length > 0 && (
                <ul className="mt-2.5 flex flex-col gap-1.5 ps-1 text-xs text-(--s-muted)">
                  {row.details.map((detail) => (
                    <li key={`${detail.kind}:${detail.label}`} className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate">
                        {detailLabel(detail)} <span className="text-(--s-subtle)">· {t("orderCount", { count: detail.orders })}</span>
                      </span>
                      <span className="shrink-0 font-montserrat tabular-nums">
                        {format.money(detail.revenuePiastres)} {format.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              ),
            }))}
          />
        )}
      </ReportCard>
      <Note>{t("channels.note")}</Note>
    </>
  );
}
