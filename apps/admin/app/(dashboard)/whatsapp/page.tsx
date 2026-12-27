import { Suspense } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { CART_REMINDER_PRICE_PIASTRES } from "@workspace/lib/cart-reminders";
import {
  WHATSAPP_MESSAGE_STATUSES,
  WHATSAPP_PROVIDERS,
  WHATSAPP_USAGE_DAYS,
  deliveredPercent,
  formatCentsUsd,
  formatMicrosUsd,
  isBackendFullyConfigured,
  parseUsageDays,
  parseWhatsAppMessageStatus,
  profitMicros,
  sumUsage,
  totalCostMicros,
  type WhatsAppUsageCounts,
} from "@workspace/lib/whatsapp/admin";
import {
  AdminPage,
  AdminTable,
  EmptyState,
  FilterBar,
  LastChange,
  LoadError,
  NoAccess,
  NameLink,
  PageSkeleton,
  Panel,
  PanelBody,
  PanelHeader,
  Pill,
  StatCard,
  StatGrid,
  StatusBadge,
  UrlTabs,
  ConfirmAction,
  date,
  dateTime,
  money,
  number,
  percent,
  statusMeta,
  time,
  type AdminTableColumn,
  type AdminTableRow,
} from "@/components/admin-ui";
import { setCartRemindersAction } from "./whatsapp.server";
import { lastSettingChange } from "../_lib/last-change.server";
import { AdminPager, buildHref } from "../_components/admin-pager";
import { sellerHref, storeHref } from "../_components/entity/entity-href.lib";
import { menuPage, pageMetadata } from "../_components/layout/sidebar.config";
import { FailedMessagesTable, TemplateActions, TemplatePreviewButton, WhatsAppSettingsForm } from "./whatsapp.client";
import {
  loadCartReminders,
  loadFailedWhatsAppMessages,
  loadSellerWhatsAppMessages,
  loadWhatsAppConnection,
  loadWhatsAppSettings,
  loadWhatsAppTemplates,
  loadWhatsAppUsage,
  type WhatsAppLoadError,
} from "./whatsapp.data";
import {
  BACKEND_ERROR_MESSAGES,
  EVENT_LABELS,
  PROVIDER_LABELS,
  REMINDER_LABELS,
  WHATSAPP_TABS,
  parseProviderFilter,
  parseTab,
  type WhatsAppTab,
} from "./whatsapp.lib";

export const metadata = pageMetadata("/whatsapp");
export const instant = true;

type Search = { tab?: string; days?: string; page?: string; code?: string; provider?: string; status?: string };
type SettingsLoad = Awaited<ReturnType<typeof loadWhatsAppSettings>>;

/** Admin › WhatsApp (ROADMAP.md F-109, docs/whatsapp.md §6). Same permission as Billing. Never cached. */
export default function WhatsAppPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <AdminPage
      title={menuPage("/whatsapp").title}
      description="Order updates sent to shoppers from the Tallaby number, through Twilio or Meta. Tallaby pays the provider; the order confirmation is free for sellers. Every change here is logged."
    >
      <Suspense fallback={<PageSkeleton kind="form" />}>
        <WhatsAppContent searchParams={searchParams} />
      </Suspense>
    </AdminPage>
  );
}

function Problem({ error }: { error: WhatsAppLoadError }) {
  if (error === "failed") return <LoadError message="WhatsApp could not be loaded." />;
  if (error === "forbidden") return <NoAccess to="see WhatsApp" />;
  return (
    <Panel>
      <EmptyState
        title="WhatsApp isn't set up on this database."
        hint="Database migration 0180 is not applied."
      />
    </Panel>
  );
}

/** Owner, 2026-11-26: off until the Meta business account is verified and the number is registered. */
function OffBanner() {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-[14px] bg-accent-soft px-4 py-3 text-sm text-accent-ink">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        <b className="font-semibold">WhatsApp is off.</b> It stays off until the chosen provider is ready: Twilio&apos;s settings and sender, or a verified
        Meta business account with a registered number (docs/whatsapp-meta-setup.md).
      </span>
    </div>
  );
}

async function WhatsAppContent({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const tab = parseTab(sp.tab);
  // The banner shows unless the saved switch is on (also when settings can't load, e.g. no 0180).
  const settings = await loadWhatsAppSettings();
  return (
    <>
      {settings.data?.enabled !== true && <OffBanner />}
      <UrlTabs baseHref="/whatsapp" active={tab} tabs={[...WHATSAPP_TABS]} />
      <Suspense key={JSON.stringify(sp)} fallback={<PageSkeleton kind={tab === "settings" ? "form" : "list"} />}>
        <TabContent tab={tab} sp={sp} settings={settings} />
      </Suspense>
    </>
  );
}

function TabContent({ tab, sp, settings }: { tab: WhatsAppTab; sp: Search; settings: SettingsLoad }) {
  switch (tab) {
    case "settings":
      return <SettingsTab result={settings} />;
    case "connection":
      return <ConnectionTab />;
    case "templates":
      return <TemplatesTab />;
    case "usage":
      return <UsageTab days={sp.days} provider={sp.provider} />;
    case "reminders":
      return <RemindersTab />;
    case "sellers":
      return <SellersTab page={sp.page} status={sp.status} />;
    case "failed":
      return <FailedTab page={sp.page} code={sp.code} />;
  }
}

async function SettingsTab({ result }: { result: SettingsLoad }) {
  if (!result.data) return <Problem error={result.error} />;
  const { updatedAt, updatedBy: _updatedBy, ...settings } = result.data;
  const change = await lastSettingChange("update_whatsapp_settings");
  return (
    // Keyed by the save: the form starts again from what was stored.
    <WhatsAppSettingsForm
      key={updatedAt ?? "never"}
      initial={settings}
      lastChange={<LastChange change={change ?? (updatedAt ? { at: updatedAt, by: null } : change)} />}
    />
  );
}

/* ── Connection ────────────────────────────────────────────────────────── */

const META_ENV = [
  ["token", "WHATSAPP_ACCESS_TOKEN"],
  ["phoneNumberId", "WHATSAPP_PHONE_NUMBER_ID"],
  ["wabaId", "WHATSAPP_WABA_ID"],
  ["appSecret", "WHATSAPP_APP_SECRET"],
  ["verifyToken", "WHATSAPP_VERIFY_TOKEN"],
  ["payloadSecret", "WHATSAPP_PAYLOAD_SECRET"],
] as const;

const TWILIO_ENV = [
  ["accountSid", "TWILIO_ACCOUNT_SID"],
  ["authToken", "TWILIO_AUTH_TOKEN"],
  ["apiKey", "TWILIO_API_KEY_SID / TWILIO_API_KEY_SECRET (optional pair)"],
  ["from", "TWILIO_WHATSAPP_FROM"],
  ["messagingServiceSid", "TWILIO_MESSAGING_SERVICE_SID (optional)"],
  ["webhookBaseUrl", "TWILIO_WEBHOOK_BASE_URL"],
  ["payloadSecret", "WHATSAPP_PAYLOAD_SECRET"],
] as const;

const QUALITY_TONE = { GREEN: "success", YELLOW: "warning", RED: "danger" } as const;

function ProviderPanel({ name, ready, configured, env, children }: { name: string; ready: boolean; configured: boolean; env: ReactNode; children: ReactNode }) {
  return (
    <Panel>
      <PanelHeader title={name} action={<Pill tone={ready ? "success" : "danger"}>{ready ? "Ready" : "Not ready"}</Pill>} />
      <PanelBody className="gap-5">
        <section className="space-y-2.5">
          <h3 className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
            Backend settings
            <Pill tone={configured ? "success" : "danger"}>{configured ? "Complete" : "Not complete"}</Pill>
          </h3>
          <ul className="space-y-2">{env}</ul>
          <p className="text-xs text-muted-foreground">Only whether each value is set. The values stay in the backend.</p>
        </section>
        {children}
      </PanelBody>
    </Panel>
  );
}

function EnvLine({ name, set, missingTone }: { name: string; set: boolean; missingTone: "danger" | "neutral" }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="min-w-0 font-mono text-xs [overflow-wrap:anywhere]">{name}</span>
      <Pill tone={set ? "success" : missingTone}>{set ? "Set" : "Not set"}</Pill>
    </li>
  );
}

function Facts({ title, facts, children }: { title: string; facts?: [string, ReactNode][]; children?: ReactNode }) {
  return (
    <section className="space-y-2.5 border-t pt-4 text-sm">
      <h3 className="font-semibold">{title}</h3>
      {children}
      {facts && (
        <dl className="space-y-2">
          {facts.map(([label, value]) => (
            <div key={label} className="flex items-start justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd dir="auto" className="min-w-0 text-right [overflow-wrap:anywhere]">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

async function ConnectionTab() {
  const result = await loadWhatsAppConnection();
  if (!result.data) return <Problem error={result.error} />;
  if (!result.data.ok) return <LoadError message={BACKEND_ERROR_MESSAGES[result.data.error]} />;
  const { configured, phone, error, providers } = result.data.data;
  const { twilio, meta } = providers;
  const sender = twilio.sender?.status;
  const reminder = twilio.reminderSender;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <ProviderPanel
        name={PROVIDER_LABELS.twilio}
        ready={twilio.ready}
        configured={twilio.ready}
        env={TWILIO_ENV.map(([key, name]) => (
          <EnvLine key={key} name={name} set={twilio.env[key]} missingTone="neutral" />
        ))}
      >
        <Facts
          title="WhatsApp sender"
          facts={sender ? [["Status", <Pill key="status" tone={sender.toUpperCase() === "ONLINE" ? "success" : "warning"}>{sender}</Pill>]] : undefined}
        >
          {!sender && (
            <p className="text-muted-foreground">
              {twilio.ready ? "Twilio did not report the sender's status." : "Complete Twilio's settings first."}
            </p>
          )}
        </Facts>
        <Facts
          title="Cart reminder number"
          facts={
            reminder?.status
              ? [["Status", <Pill key="status" tone={reminder.status.toUpperCase() === "ONLINE" ? "success" : "warning"}>{reminder.status}</Pill>]]
              : undefined
          }
        >
          {!reminder?.status && (
            <p className="text-muted-foreground">
              {reminder ? "Twilio did not report the number's status." : "Not set (TWILIO_WHATSAPP_REMINDER_FROM). Only cart reminders need it."}
            </p>
          )}
        </Facts>
      </ProviderPanel>
      <ProviderPanel
        name={PROVIDER_LABELS.meta}
        ready={meta.ready}
        configured={isBackendFullyConfigured(configured)}
        env={META_ENV.map(([key, name]) => (
          <EnvLine key={key} name={name} set={configured[key]} missingTone="danger" />
        ))}
      >
        <Facts
          title="Phone number"
          facts={
            phone
              ? [
                  ["Display name", phone.displayName ?? "—"],
                  ["Name status", phone.nameStatus ?? "—"],
                  [
                    "Quality rating",
                    <Pill key="quality" tone={QUALITY_TONE[phone.qualityRating as keyof typeof QUALITY_TONE] ?? "neutral"}>
                      {phone.qualityRating ?? "—"}
                    </Pill>,
                  ],
                  ["Messaging limit", phone.messagingLimit ?? "—"],
                ]
              : undefined
          }
        >
          {error && <p className="text-destructive-foreground">{error}</p>}
          {!phone && <p className="text-muted-foreground">Not read from Meta yet.</p>}
        </Facts>
      </ProviderPanel>
    </div>
  );
}

/* ── Templates ─────────────────────────────────────────────────────────── */

const TEMPLATE_COLUMNS: AdminTableColumn[] = [
  { id: "name", header: "Name", sortable: true },
  { id: "language", header: "Language", sortable: true },
  { id: "category", header: "Category", sortable: true },
  { id: "status", header: "Status", sortable: true },
  { id: "providerId", header: "Provider id" },
  { id: "reason", header: "Reason" },
  { id: "quality", header: "Quality" },
  { id: "synced", header: "Synced", sortable: true, descFirst: true },
  { id: "preview", header: "", align: "end" },
];

async function TemplatesTab() {
  const result = await loadWhatsAppTemplates();
  if (!result.data) return <Problem error={result.error} />;
  const { provider, rows } = result.data;
  return (
    <Panel>
      <PanelHeader
        title={`${number(rows.length)} templates on ${PROVIDER_LABELS[provider]}`}
        description="The texts are in code. Submit sends the ones the provider doesn't have yet; Sync reads every status back."
        action={<TemplateActions provider={provider} />}
      />
      <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
        <AdminTable
          columns={TEMPLATE_COLUMNS}
          rows={rows.map((row) => {
            const id = row.metaTemplateId ?? row.contentSid;
            return {
              id: `${row.name}:${row.language}`,
              sortValues: { name: row.name, status: statusMeta("messageTemplate", row.status).label, synced: row.syncedAt },
              cells: {
                name: <span className="font-mono text-xs [overflow-wrap:anywhere]">{row.name}</span>,
                language: row.language,
                category: row.category,
                status: <StatusBadge kind="messageTemplate" status={row.status} />,
                providerId: id ? (
                  <span className="block max-w-40 truncate font-mono text-xs" title={id}>
                    {id}
                  </span>
                ) : (
                  "—"
                ),
                reason: <span className="block max-w-60 text-xs whitespace-normal text-muted-foreground">{row.rejectedReason ?? "—"}</span>,
                quality: row.quality ?? "—",
                synced: <span className="whitespace-nowrap text-muted-foreground">{dateTime(row.syncedAt)}</span>,
                preview: <TemplatePreviewButton name={row.name} language={row.language} preview={row.preview} />,
              },
            };
          })}
        />
      </PanelBody>
    </Panel>
  );
}

/* ── Usage ─────────────────────────────────────────────────────────────── */

const delivered = (c: WhatsAppUsageCounts) => percent(deliveredPercent(c.delivered, c.attempted));
const profit = (c: WhatsAppUsageCounts) => profitMicros(c.revenueCents, totalCostMicros(c));

const USAGE_COLUMNS: AdminTableColumn[] = [
  { id: "messages", header: "Messages" },
  { id: "delivered", header: "Delivered" },
  { id: "read", header: "Read" },
  { id: "failed", header: "Failed" },
  { id: "meta", header: "Meta cost" },
  { id: "twilio", header: "Twilio fee" },
  { id: "total", header: "Total cost" },
  { id: "revenue", header: "Revenue" },
  { id: "profit", header: "Profit" },
  { id: "confirms", header: "Yes / no" },
].map((column) => ({ ...column, sortable: true, descFirst: true, align: "end" }));

const usageCells = (c: WhatsAppUsageCounts): AdminTableRow["cells"] => ({
  messages: number(c.messages),
  delivered: delivered(c),
  read: number(c.read),
  failed: number(c.failed),
  meta: (
    <>
      {formatMicrosUsd(c.costMicros)}
      {c.estimatedCostMessages > 0 && (
        <span className="ml-1 text-xs text-muted-foreground" title="Estimated on Twilio messages">
          est.
        </span>
      )}
    </>
  ),
  twilio: formatMicrosUsd(c.providerFeeMicros),
  total: formatMicrosUsd(totalCostMicros(c)),
  revenue: formatCentsUsd(c.revenueCents),
  profit: formatMicrosUsd(profit(c)),
  confirms: `${number(c.confirms)} / ${number(c.cancels)}`,
});

const usageSort = (c: WhatsAppUsageCounts): AdminTableRow["sortValues"] => ({
  messages: c.messages,
  delivered: deliveredPercent(c.delivered, c.attempted),
  read: c.read,
  failed: c.failed,
  meta: c.costMicros,
  twilio: c.providerFeeMicros,
  total: totalCostMicros(c),
  revenue: c.revenueCents,
  profit: profit(c),
  confirms: c.confirms,
});

async function UsageTab({ days: daysRaw, provider: providerRaw }: { days?: string; provider?: string }) {
  const result = await loadWhatsAppUsage(parseUsageDays(daysRaw), parseProviderFilter(providerRaw));
  if (!result.data) return <Problem error={result.error} />;
  const { perDay, topStores } = result.data;
  const total = sumUsage(perDay);
  return (
    <>
      <FilterBar
        filters={[
          {
            id: "days",
            title: "Period",
            type: "select",
            defaultValue: String(parseUsageDays(undefined)),
            options: WHATSAPP_USAGE_DAYS.map((days) => ({ value: String(days), label: `Last ${days} days` })),
          },
          {
            id: "provider",
            title: "Provider",
            type: "select",
            allLabel: "All providers",
            options: WHATSAPP_PROVIDERS.map((provider) => ({ value: provider, label: PROVIDER_LABELS[provider] })),
          },
        ]}
      />
      <StatGrid>
        <StatCard label="Messages" value={total.messages} />
        <StatCard label="Delivered" value={delivered(total)} hint={`${number(total.delivered)} of ${number(total.attempted)} sent`} />
        <StatCard
          label="Meta cost"
          value={formatMicrosUsd(total.costMicros)}
          hint={total.estimatedCostMessages > 0 ? "Estimated on Twilio messages" : undefined}
        />
        <StatCard label="Twilio fee" value={formatMicrosUsd(total.providerFeeMicros)} />
        <StatCard label="Total cost" value={formatMicrosUsd(totalCostMicros(total))} />
        <StatCard
          label="Revenue (USD, old prices)"
          value={formatCentsUsd(total.revenueCents)}
          hint="Only prices saved in USD before the move to EGP. Today's charges are in the wallet transactions."
        />
        <StatCard label="Profit (USD)" value={formatMicrosUsd(profit(total))} />
        <StatCard label="Confirms / cancels" value={`${number(total.confirms)} / ${number(total.cancels)}`} hint="By WhatsApp button" />
      </StatGrid>

      <Panel>
        <PanelHeader title="Per day" description="Cairo days. Yes / no: orders confirmed and cancelled with the WhatsApp buttons." />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={[{ id: "day", header: "Day", sortable: true, descFirst: true, className: "whitespace-nowrap" }, ...USAGE_COLUMNS]}
            defaultSort={{ id: "day", desc: true }}
            emptyMessage="No messages in this range."
            rows={perDay.map((row) => ({ id: row.day, cells: { day: row.day, ...usageCells(row) }, sortValues: usageSort(row) }))}
          />
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="Top stores" description="The 20 that sent the most" />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={[{ id: "store", header: "Store", sortable: true }, ...USAGE_COLUMNS]}
            defaultSort={{ id: "messages", desc: true }}
            emptyMessage="No store messages in this range."
            rows={topStores.map((row) => {
              const name = row.storeName ?? row.storeId.slice(0, 8);
              return {
                id: row.storeId,
                cells: { store: <NameLink href={storeHref(row.storeId)} name={name} className="sm:max-w-56" />, ...usageCells(row) },
                sortValues: { store: name, ...usageSort(row) },
              };
            })}
          />
        </PanelBody>
      </Panel>
    </>
  );
}

/* ── Cart reminders ────────────────────────────────────────────────────── */

/** Admin › WhatsApp › Cart reminders (ROADMAP.md F-158): the switch of both paid apps, what WhatsApp still needs, and the numbers. */
async function RemindersTab() {
  const [result, change] = await Promise.all([loadCartReminders(), lastSettingChange("set_cart_reminders")]);
  if (!result.data) return <Problem error={result.error} />;
  const { available, channels, days, whatsapp } = result.data;
  const needs: [string, boolean, string][] = [
    ["WhatsApp is on, through Twilio", whatsapp.on, "Settings"],
    [
      "The reminder number is set",
      whatsapp.reminderNumber === true,
      whatsapp.reminderNumber === null ? "The backend didn't answer" : "TWILIO_WHATSAPP_REMINDER_FROM on the backend",
    ],
    ["The message is approved", whatsapp.approved.length > 0, "Templates › tallaby_cart_reminder"],
  ];
  return (
    <>
      {!available && (
        <Panel>
          <EmptyState title="Cart reminders aren't set up on this database." hint="Database migration 0221 is not applied." />
        </Panel>
      )}
      {channels.map((row) => (
        <Panel key={row.channel}>
          <PanelHeader
            title={
              <span className="flex flex-wrap items-center gap-2">
                {REMINDER_LABELS[row.channel]} <Pill tone={row.enabled ? "success" : "neutral"}>{row.enabled ? "On" : "Off"}</Pill>
              </span>
            }
            description={`Sellers pay ${money(CART_REMINDER_PRICE_PIASTRES / 100)} for each ${row.channel === "whatsapp" ? "message that was delivered" : "email that was sent"}. The price is set in code.`}
            action={
              <ConfirmAction
                label={row.enabled ? "Turn off" : "Turn on"}
                variant={row.enabled ? "outline" : "default"}
                confirm
                destructive={row.enabled}
                disabled={!available && !row.enabled}
                title={`${row.enabled ? "Turn off" : "Turn on"} ${REMINDER_LABELS[row.channel].toLowerCase()} for all stores?`}
                description={
                  row.enabled
                    ? "Every store's reminders and their charges stop now. The app shows as coming soon."
                    : "Every seller can install the app. Reminders go to customers of the stores that do, and each store's wallet pays for its own."
                }
                confirmLabel={row.enabled ? "Turn off" : "Turn on"}
                payload={{ channel: row.channel, on: !row.enabled }}
                reasonRequired={false}
                action={setCartRemindersAction}
              />
            }
          />
          <PanelBody className="gap-4">
            {row.channel === "whatsapp" && (
              <ul className="space-y-2 text-sm">
                {needs.map(([label, ready, where]) => (
                  <li key={label} className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      {label}
                      {!ready && <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">{where}</span>}
                    </span>
                    <Pill tone={ready ? "success" : "warning"}>{ready ? "Ready" : "Needed"}</Pill>
                  </li>
                ))}
              </ul>
            )}
            <StatGrid>
              <StatCard label="Stores using it" value={row.stores} />
              <StatCard label={`Sent in ${days} days`} value={row.sent} />
              <StatCard label="Orders after a reminder" value={row.orders} />
              <StatCard label="Charged to stores" value={money(row.chargedPiastres / 100)} hint="Before what the message costs Tallaby" />
            </StatGrid>
          </PanelBody>
        </Panel>
      ))}
      <LastChange change={change} />
    </>
  );
}

/* ── Messages ──────────────────────────────────────────────────────────── */

async function FailedTab({ page, code }: { page?: string; code?: string }) {
  const result = await loadFailedWhatsAppMessages(page, code);
  if (!result.data) return <Problem error={result.error} />;
  // Keyed by the page and filter: a selection never carries over to other rows.
  return <FailedMessagesTable key={`${result.data.page}:${code ?? ""}`} data={result.data} />;
}

const SELLER_MESSAGE_COLUMNS: AdminTableColumn[] = [
  { id: "seller", header: "Seller" },
  { id: "store", header: "Store" },
  { id: "event", header: "Message and phone" },
  { id: "status", header: "Status" },
  { id: "queued", header: "Queued" },
  { id: "sent", header: "Sent" },
  { id: "delivered", header: "Delivered" },
  { id: "read", header: "Read" },
];

const when = (value: string | null) =>
  value ? (
    <span className="block whitespace-nowrap">
      {date(value)}
      <span className="block text-xs text-muted-foreground">{time(value)}</span>
    </span>
  ) : (
    "—"
  );

/** Admin › WhatsApp › Messages to sellers (ROADMAP.md F-138d): read-only; Failed messages retries them. */
async function SellersTab({ page, status: statusRaw }: { page?: string; status?: string }) {
  const status = parseWhatsAppMessageStatus(statusRaw);
  const result = await loadSellerWhatsAppMessages(page, status);
  if (!result.data) return <Problem error={result.error} />;
  const { rows, total, pageSize, statusCounts, page: current } = result.data;
  return (
    <>
      <FilterBar
        filters={[
          {
            id: "status",
            title: "Status",
            type: "select",
            options: WHATSAPP_MESSAGE_STATUSES.filter((item) => item === status || (statusCounts[item] ?? 0) > 0).map((item) => ({
              value: item,
              label: `${statusMeta("message", item).label} · ${number(statusCounts[item] ?? 0)}`,
            })),
          },
        ]}
      />
      <Panel>
        <PanelHeader
          title={`${number(total)} ${total === 1 ? "message" : "messages"}`}
          description={'WhatsApp messages sent to sellers, such as "your store is offline, top up your wallet". Retry failed ones in Failed messages.'}
        />
        <PanelBody className="px-0 pt-2 pb-3 sm:px-2">
          <AdminTable
            columns={SELLER_MESSAGE_COLUMNS}
            emptyMessage={status ? "No messages with this status." : "No messages to sellers yet."}
            rows={rows.map((row) => ({
              id: row.id,
              cells: {
                seller: (
                  <div className="sm:max-w-36">
                    <NameLink href={sellerHref(row.sellerId)} name={row.sellerName ?? row.sellerId.slice(0, 8)} />
                    {row.sellerEmail && (
                      <span className="block truncate text-xs text-muted-foreground" title={row.sellerEmail}>
                        {row.sellerEmail}
                      </span>
                    )}
                  </div>
                ),
                store: row.storeName ? <NameLink name={row.storeName} className="max-w-32" /> : "—",
                event: (
                  <span className="block whitespace-nowrap">
                    {EVENT_LABELS[row.event] ?? row.event}
                    <span className="block font-mono text-xs text-muted-foreground">{row.maskedPhone || "—"}</span>
                  </span>
                ),
                status: (
                  <>
                    <StatusBadge kind="message" status={row.status} />
                    {row.status === "failed" && (row.errorCode !== null || row.errorTitle) && (
                      <span className="mt-1 block text-xs whitespace-normal sm:w-40 text-destructive-foreground">
                        {[row.errorCode, row.errorTitle].filter((part) => part !== null && part !== "").join(" · ")}
                      </span>
                    )}
                  </>
                ),
                queued: when(row.createdAt),
                sent: when(row.sentAt),
                delivered: when(row.deliveredAt),
                read: when(row.readAt),
              },
            }))}
          />
          <div className="px-3">
            <AdminPager page={current} pages={Math.ceil(total / pageSize)} href={(next) => buildHref("/whatsapp", { tab: "sellers", status, page: next })} />
          </div>
        </PanelBody>
      </Panel>
    </>
  );
}
