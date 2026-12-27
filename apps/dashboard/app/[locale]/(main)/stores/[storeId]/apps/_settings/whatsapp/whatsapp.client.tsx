"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Ban,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  History,
  LoaderCircle,
  MessageCircle,
  Send,
  ThumbsUp,
  Wallet,
  XCircle,
} from "lucide-react";

import { WHATSAPP_EVENTS, WHATSAPP_MESSAGE_STATUSES, WHATSAPP_STATUS_EVENTS, type WhatsAppEvent, type WhatsAppLocale } from "@workspace/lib/whatsapp/events";
import type {
  StoreWhatsAppMessageRow,
  StoreWhatsAppMessagesPage,
  StoreWhatsAppOverview,
} from "@workspace/lib/whatsapp/store/server";
import { Link } from "@/i18n/navigation";
import {
  EmptyState,
  Note,
  NativeSelect,
  ResponsiveTable,
  SectionCard,
  SellerButton,
  StatItem,
  StatStrip,
  StatusBadge,
  Tag,
  type BadgeTone,
  type Column,
} from "@/components/seller-ui";
import { WHATSAPP_ORDER_STATUS_PIASTRES } from "@workspace/lib/billing";
import { formatDateTime, formatNumber, formatPiastres } from "@/lib/i18n/format";
import { OrderMessageSwitches } from "../order-messages/order-message-switches.client";
import { loadWhatsAppMessages } from "./whatsapp.server";
import { whatsAppEventPreview } from "./whatsapp-preview.lib";
import { storePageHref } from "@/lib/navigation/storeless-routes.lib";

const STATUS_TONE: Record<string, BadgeTone> = {
  queued: "muted",
  sending: "info",
  sent: "info",
  delivered: "success",
  read: "success",
  failed: "danger",
  skipped: "muted",
  unknown: "warning",
};

/**
 * Store › Apps › WhatsApp customer order notifications (ROADMAP.md F-109, F-127,
 * docs/whatsapp.md §5): the free confirmation, the paid status pack, the last 30
 * days and the history. While the admin has WhatsApp off, everything is
 * read-only with a "Coming soon" note.
 */
export function WhatsAppApp({
  storeId,
  storeName,
  readOnly,
  overview,
  initialMessages,
}: {
  storeId: string;
  storeName: string;
  readOnly: boolean;
  overview: StoreWhatsAppOverview;
  initialMessages: StoreWhatsAppMessagesPage;
}) {
  const t = useTranslations("whatsappApp");
  const locale = useLocale();
  const comingSoon = !overview.global.enabled;
  const sendable = new Set<WhatsAppEvent>(overview.global.eventsEnabled);

  return (
    <div className="flex flex-col gap-5">
      {comingSoon && (
        <Note tone="amber" icon={Clock}>
          <b className="block text-(--s-ink)">{t("comingSoon.title")}</b>
          {t("comingSoon.body")}
        </Note>
      )}

      <OrderMessageSwitches
        app="whatsapp"
        storeId={storeId}
        initial={overview.store}
        locked={comingSoon}
        readOnly={readOnly}
        confirmationDetail={<EventPreview event="order_placed" storeName={storeName} />}
        // Nothing to buy while Tallaby has every status message paused.
        statusesAvailable={WHATSAPP_STATUS_EVENTS.some((event) => sendable.has(event))}
        statuses={WHATSAPP_STATUS_EVENTS.map((event) => ({
          key: event,
          label: (
            <span className="flex flex-wrap items-center gap-2">
              {t(`events.items.${event}.label`)}
              {!comingSoon && !sendable.has(event) && <Tag tone="muted">{t("events.pausedGlobally")}</Tag>}
            </span>
          ),
          description: t(`events.items.${event}.description`),
          detail: <EventPreview event={event} storeName={storeName} />,
        }))}
      />

      <section aria-label={t("stats.title", { days: overview.stats.days })} className="flex flex-col gap-2">
        <h2 className="px-1 text-[13px] font-semibold text-(--s-muted)">{t("stats.title", { days: overview.stats.days })}</h2>
        <StatStrip>
          <StatItem icon={Send} tone="info" label={t("stats.sent")} value={formatNumber(overview.stats.sent, locale)} />
          <StatItem icon={CheckCheck} tone="success" label={t("stats.delivered")} value={formatNumber(overview.stats.delivered, locale)} />
          <StatItem icon={Eye} tone="success" label={t("stats.read")} value={formatNumber(overview.stats.read, locale)} />
          <StatItem icon={XCircle} tone="danger" label={t("stats.failed")} value={formatNumber(overview.stats.failed, locale)} />
          <StatItem icon={ThumbsUp} tone="primary" label={t("stats.confirmed")} value={formatNumber(overview.stats.confirmedByButton, locale)} />
          <StatItem icon={Ban} tone="neutral" label={t("stats.cancelled")} value={formatNumber(overview.stats.cancelledByButton, locale)} />
          <StatItem
            icon={Wallet}
            tone="accent"
            label={t("stats.cost")}
            value={overview.stats.chargedMessages === 0 ? t("price.free") : formatPiastres(overview.stats.chargedMessages * WHATSAPP_ORDER_STATUS_PIASTRES, locale)}
          />
        </StatStrip>
      </section>

      <MessageHistory storeId={storeId} initial={initialMessages} />
    </div>
  );
}

/** "Preview" and, when open, the fixed Tallaby message in both languages with the store's name. */
function EventPreview({ event, storeName }: { event: WhatsAppEvent; storeName: string }) {
  const t = useTranslations("whatsappApp");
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-start gap-3">
      <SellerButton size="xs" variant="mini" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Eye aria-hidden />
        {open ? t("events.hidePreview") : t("events.preview")}
      </SellerButton>
      {open && (
        <div className="grid w-full grid-cols-2 gap-3 max-[720px]:grid-cols-1">
          {(["ar", "en"] as const satisfies readonly WhatsAppLocale[]).map((language) => (
            <figure key={language} className="flex flex-col gap-1.5">
              <figcaption className="text-xs font-semibold text-(--s-subtle)">{t(`events.previewLanguage.${language}`)}</figcaption>
              <p
                dir={language === "ar" ? "rtl" : "ltr"}
                lang={language}
                className="whitespace-pre-line rounded-2xl rounded-ss-sm bg-[#E7FFDB] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#111B21] shadow-[0_1px_1px_rgb(0_0_0/0.08)]"
              >
                {whatsAppEventPreview(event, language, storeName)}
              </p>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

function MessageHistory({ storeId, initial }: { storeId: string; initial: StoreWhatsAppMessagesPage }) {
  const t = useTranslations("whatsappApp");
  const locale = useLocale();
  const [pending, startTransition] = useTransition();
  const [data, setData] = useState(initial);
  const [status, setStatus] = useState<string>("");
  const [event, setEvent] = useState<string>("");
  const filtered = Boolean(status || event);

  const load = (next: { page: number; status: string; event: string }) => {
    startTransition(async () => {
      const result = await loadWhatsAppMessages(storeId, {
        page: next.page,
        status: next.status || null,
        event: next.event || null,
      });
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      setData(result.data);
    });
  };

  const eventLabel = (value: string) =>
    (WHATSAPP_EVENTS as readonly string[]).includes(value) ? t(`events.items.${value}.label`) : t("history.reply");

  const columns: Column<StoreWhatsAppMessageRow>[] = [
    {
      key: "order",
      header: t("history.columns.order"),
      phone: "title",
      cell: (row) =>
        row.orderId && row.orderNumber ? (
          <Link href={storePageHref(storeId, `/orders?order=${encodeURIComponent(row.orderId)}`)} className="font-semibold text-(--s-link) hover:underline">
            <bdi dir="ltr">{row.orderNumber}</bdi>
          </Link>
        ) : (
          <span className="text-(--s-faint)">—</span>
        ),
    },
    {
      key: "status",
      header: t("history.columns.status"),
      phone: "end",
      cell: (row) => <StatusBadge tone={STATUS_TONE[row.status] ?? "muted"}>{t(`history.status.${row.status}`)}</StatusBadge>,
    },
    { key: "event", header: t("history.columns.event"), phone: "sub", cell: (row) => eventLabel(row.event) },
    {
      key: "time",
      header: t("history.columns.time"),
      phone: "endSub",
      cell: (row) => <span className="whitespace-nowrap text-(--s-subtle)">{formatDateTime(row.createdAt, locale)}</span>,
    },
    {
      key: "phone",
      header: t("history.columns.phone"),
      cell: (row) => (
        <bdi dir="ltr" className="tabular-nums">
          {row.phone || "—"}
        </bdi>
      ),
    },
    {
      key: "price",
      header: t("history.columns.price"),
      wideOnly: true,
      cell: (row) => (row.priceUsdCents === 0 ? t("price.free") : formatPiastres(WHATSAPP_ORDER_STATUS_PIASTRES, locale)),
    },
  ];

  return (
    <SectionCard
      icon={History}
      title={t("history.title")}
      description={t("history.description")}
      action={pending ? <LoaderCircle className="size-4 animate-spin text-(--s-subtle)" aria-hidden /> : null}
    >
      <div className="grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
        <NativeSelect
          aria-label={t("history.filters.status")}
          value={status}
          disabled={pending}
          onChange={(e) => {
            setStatus(e.target.value);
            load({ page: 1, status: e.target.value, event });
          }}
        >
          <option value="">{t("history.filters.allStatuses")}</option>
          {WHATSAPP_MESSAGE_STATUSES.map((value) => (
            <option key={value} value={value}>
              {t(`history.status.${value}`)}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label={t("history.filters.event")}
          value={event}
          disabled={pending}
          onChange={(e) => {
            setEvent(e.target.value);
            load({ page: 1, status, event: e.target.value });
          }}
        >
          <option value="">{t("history.filters.allEvents")}</option>
          {WHATSAPP_EVENTS.map((value) => (
            <option key={value} value={value}>
              {t(`events.items.${value}.label`)}
            </option>
          ))}
        </NativeSelect>
      </div>

      {data.rows.length === 0 ? (
        <EmptyState
          icon={MessageCircle}
          title={filtered ? t("history.emptyFilteredTitle") : t("history.emptyTitle")}
          description={filtered ? t("history.emptyFilteredBody") : t("history.emptyBody")}
        />
      ) : (
        <div className="-mx-6 max-[720px]:-mx-4">
          <ResponsiveTable label={t("history.title")} columns={columns} rows={data.rows} rowKey={(row) => row.id} />
        </div>
      )}

      {data.pageCount > 1 && (
        <nav aria-label={t("history.pagination")} className="flex items-center justify-between gap-3">
          <SellerButton
            size="xs"
            variant="mini"
            disabled={pending || data.page <= 1}
            onClick={() => load({ page: data.page - 1, status, event })}
          >
            <ChevronRight aria-hidden className="ltr:rotate-180" />
            {t("history.previous")}
          </SellerButton>
          <span className="text-xs text-(--s-subtle)">
            {t("history.page", { page: formatNumber(data.page, locale), pages: formatNumber(data.pageCount, locale) })}
          </span>
          <SellerButton
            size="xs"
            variant="mini"
            disabled={pending || data.page >= data.pageCount}
            onClick={() => load({ page: data.page + 1, status, event })}
          >
            {t("history.next")}
            <ChevronLeft aria-hidden className="ltr:rotate-180" />
          </SellerButton>
        </nav>
      )}
    </SectionCard>
  );
}
