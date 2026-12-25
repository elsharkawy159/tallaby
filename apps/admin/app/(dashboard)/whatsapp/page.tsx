import { Suspense } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import {
  WHATSAPP_PROVIDERS,
  WHATSAPP_USAGE_DAYS,
  deliveredPercent,
  isBackendFullyConfigured,
  formatCentsUsd,
  formatMicrosUsd,
  WHATSAPP_MESSAGE_STATUSES,
  parseWhatsAppMessageStatus,
  parseUsageDays,
  profitMicros,
  sumUsage,
  totalCostMicros,
  type WhatsAppUsageCounts,
} from "@workspace/lib/whatsapp/admin";
import { Badge } from "@workspace/ui/components/badge";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@workspace/ui/components/table";
import { cn } from "@workspace/ui/lib/utils";
import { FailedMessagesTable, TemplateActions, TemplatePreviewButton, WhatsAppSettingsForm } from "./whatsapp.client";
import {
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
  MESSAGE_STATUS_LABELS,
  PROVIDER_LABELS,
  WHATSAPP_TABS,
  cairoTime,
  messageStatusTone,
  num,
  parseProviderFilter,
  parseTab,
  templateStatusTone,
  type Tone,
  type WhatsAppTab,
} from "./whatsapp.lib";
import { TableSkeleton } from "../_components/skeletons/page-skeletons";
import { pageMetadata } from "../_components/layout/sidebar.config";

export const metadata = pageMetadata("/whatsapp");
export const instant = true;

type Search = { tab?: string; days?: string; page?: string; code?: string; provider?: string; status?: string };
type SettingsLoad = Awaited<ReturnType<typeof loadWhatsAppSettings>>;

const TONE_CLASS: Record<Tone, string> = {
  neutral: "bg-muted text-foreground",
  success: "bg-success-soft text-success",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  danger: "bg-destructive/10 text-destructive",
};

function ToneBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <Badge className={cn("font-medium", TONE_CLASS[tone])}>{children}</Badge>;
}

function Message({ children, danger }: { children: ReactNode; danger?: boolean }) {
  return (
    <Card>
      <CardContent className={cn("py-10 text-center text-sm", danger ? "text-destructive" : "text-muted-foreground")}>
        {children}
      </CardContent>
    </Card>
  );
}

function LoadError({ error }: { error: WhatsAppLoadError }) {
  return (
    <Message danger>
      {error === "forbidden"
        ? "You don't have permission to see WhatsApp."
        : error === "migration"
          ? "Database migration 0180 not applied. Apply it on this database to use WhatsApp."
          : "WhatsApp could not be loaded. Try again."}
    </Message>
  );
}

/** Owner, 2026-11-26: off until the Meta business account is verified and the number is registered. */
function OffBanner() {
  return (
    <div role="status" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        WhatsApp is off. It stays off until the chosen provider is configured: the Twilio env and sender, or the verified Meta
        business account and registered number (docs/whatsapp-meta-setup.md).
      </span>
    </div>
  );
}

/** Admin › WhatsApp (ROADMAP.md F-109, docs/whatsapp.md §6). Same permission as Billing. Never cached. */
export default function WhatsAppPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold">WhatsApp</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Order updates sent to shoppers from the Tallaby number, through Twilio or Meta directly. Tallaby pays the provider;
          sellers use it for free. Every change here is logged.
        </p>
      </div>
      <Suspense fallback={<TableSkeleton />}>
        <WhatsAppContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function WhatsAppContent({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const tab = parseTab(sp.tab);
  // The banner shows unless the saved switch is on (also when settings can't load, e.g. no 0180).
  const settings = await loadWhatsAppSettings();
  const isOn = settings.data?.enabled === true;
  return (
    <div className="space-y-5">
      {!isOn && <OffBanner />}
      <nav className="-mx-1 flex gap-1 overflow-x-auto border-b px-1" aria-label="WhatsApp sections">
        {WHATSAPP_TABS.map((t) => (
          <Link
            key={t.key}
            href={`/whatsapp?tab=${t.key}`}
            aria-current={t.key === tab ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm",
              t.key === tab ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      <TabContent tab={tab} sp={sp} settings={settings} />
    </div>
  );
}

async function TabContent({ tab, sp, settings }: { tab: WhatsAppTab; sp: Search; settings: SettingsLoad }) {
  switch (tab) {
    case "settings":
      return <SettingsTab result={settings} />;
    case "connection":
      return <ConnectionTab />;
    case "templates":
      return <TemplatesTab />;
    case "usage":
      return <UsageTab days={sp.days} provider={sp.provider} />;
    case "sellers":
      return <SellersTab page={sp.page} status={sp.status} />;
    case "failed":
      return <FailedTab page={sp.page} code={sp.code} />;
  }
}

function SettingsTab({ result }: { result: SettingsLoad }) {
  if (!result.data) return <LoadError error={result.error} />;
  const { updatedAt, updatedBy: _updatedBy, ...settings } = result.data;
  return (
    <Card>
      <CardContent className="space-y-4 py-6">
        <WhatsAppSettingsForm initial={settings} />
        <p className="text-xs text-muted-foreground">Last saved: {updatedAt ? cairoTime(updatedAt) : "never (defaults)"}</p>
      </CardContent>
    </Card>
  );
}

const ENV_LABELS = [
  ["token", "WHATSAPP_ACCESS_TOKEN"],
  ["phoneNumberId", "WHATSAPP_PHONE_NUMBER_ID"],
  ["wabaId", "WHATSAPP_WABA_ID"],
  ["appSecret", "WHATSAPP_APP_SECRET"],
  ["verifyToken", "WHATSAPP_VERIFY_TOKEN"],
  ["payloadSecret", "WHATSAPP_PAYLOAD_SECRET"],
] as const;

const TWILIO_ENV_LABELS = [
  ["accountSid", "TWILIO_ACCOUNT_SID"],
  ["authToken", "TWILIO_AUTH_TOKEN"],
  ["apiKey", "TWILIO_API_KEY_SID / TWILIO_API_KEY_SECRET (optional pair)"],
  ["from", "TWILIO_WHATSAPP_FROM"],
  ["messagingServiceSid", "TWILIO_MESSAGING_SERVICE_SID (optional)"],
  ["webhookBaseUrl", "TWILIO_WEBHOOK_BASE_URL"],
  ["payloadSecret", "WHATSAPP_PAYLOAD_SECRET"],
] as const;

function ReadyBadge({ ready }: { ready: boolean }) {
  return <ToneBadge tone={ready ? "success" : "danger"}>{ready ? "Ready" : "Not ready"}</ToneBadge>;
}

async function ConnectionTab() {
  const result = await loadWhatsAppConnection();
  if (!result.data) return <LoadError error={result.error} />;
  const connection = result.data;
  if (!connection.ok) return <Message danger>{BACKEND_ERROR_MESSAGES[connection.error]}</Message>;
  const { configured, phone, error, providers } = connection.data;
  const twilio = providers.twilio;
  return (
    <div className="space-y-6">
    <section className="space-y-3">
      <h2 className="flex items-center gap-3 text-base font-semibold">
        {PROVIDER_LABELS.meta} <ReadyBadge ready={providers.meta.ready} />
      </h2>
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-3 text-base">
            Backend env
            <ToneBadge tone={isBackendFullyConfigured(configured) ? "success" : "danger"}>
              {isBackendFullyConfigured(configured) ? "Configured" : "Not configured"}
            </ToneBadge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {ENV_LABELS.map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-3 text-sm">
              <span className="font-mono text-xs">{label}</span>
              <ToneBadge tone={configured[key] ? "success" : "danger"}>{configured[key] ? "Set" : "Missing"}</ToneBadge>
            </div>
          ))}
          <p className="pt-2 text-xs text-muted-foreground">Only whether each value is set. The values stay in the backend.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Phone number</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {error && <p className="text-destructive">{error}</p>}
          {!phone ? (
            <p className="text-muted-foreground">Not read from Meta yet.</p>
          ) : (
            <dl className="grid grid-cols-2 gap-3">
              <dt className="text-muted-foreground">Display name</dt>
              <dd>{phone.displayName ?? "—"}</dd>
              <dt className="text-muted-foreground">Name status</dt>
              <dd>{phone.nameStatus ?? "—"}</dd>
              <dt className="text-muted-foreground">Quality rating</dt>
              <dd>
                <ToneBadge tone={phone.qualityRating === "GREEN" ? "success" : phone.qualityRating === "YELLOW" ? "warning" : phone.qualityRating === "RED" ? "danger" : "neutral"}>
                  {phone.qualityRating ?? "—"}
                </ToneBadge>
              </dd>
              <dt className="text-muted-foreground">Messaging limit</dt>
              <dd>{phone.messagingLimit ?? "—"}</dd>
            </dl>
          )}
        </CardContent>
      </Card>
    </div>
    </section>
    <section className="space-y-3">
      <h2 className="flex items-center gap-3 text-base font-semibold">
        {PROVIDER_LABELS.twilio} <ReadyBadge ready={twilio.ready} />
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between gap-3 text-base">
              Backend env
              <ToneBadge tone={twilio.ready ? "success" : "danger"}>{twilio.ready ? "Configured" : "Not configured"}</ToneBadge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {TWILIO_ENV_LABELS.map(([key, label]) => (
              <div key={key} className="flex items-center justify-between gap-3 text-sm">
                <span className="font-mono text-xs">{label}</span>
                <ToneBadge tone={twilio.env[key] ? "success" : "neutral"}>{twilio.env[key] ? "Set" : "Not set"}</ToneBadge>
              </div>
            ))}
            <p className="pt-2 text-xs text-muted-foreground">Only whether each value is set. The values stay in the backend.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">WhatsApp sender</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {!twilio.ready ? (
              <p className="text-muted-foreground">Complete the Twilio env first.</p>
            ) : twilio.sender?.status ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Sender status</span>
                <ToneBadge tone={twilio.sender.status.toUpperCase() === "ONLINE" ? "success" : "warning"}>{twilio.sender.status}</ToneBadge>
              </div>
            ) : (
              <p className="text-muted-foreground">Configured. Twilio did not report the sender&apos;s status.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
    </div>
  );
}

const STATUS_LABEL: Record<string, string> = {
  not_submitted: "Not submitted",
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  paused: "Paused",
  disabled: "Disabled",
};

async function TemplatesTab() {
  const result = await loadWhatsAppTemplates();
  if (!result.data) return <LoadError error={result.error} />;
  const { provider } = result.data;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <Badge variant="outline">Provider: {PROVIDER_LABELS[provider]}</Badge>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Tallaby&apos;s templates are in code. Submit sends the ones the active provider doesn&apos;t have yet; Sync reads every
            status back.
          </p>
        </div>
        <TemplateActions provider={provider} />
      </div>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Language</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Provider id</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Quality</TableHead>
              <TableHead>Synced</TableHead>
              <TableHead className="text-right">Preview</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.data.rows.map((t) => (
              <TableRow key={`${t.name}:${t.language}`}>
                <TableCell className="font-mono text-xs">{t.name}</TableCell>
                <TableCell>{t.language}</TableCell>
                <TableCell>{t.category}</TableCell>
                <TableCell>
                  <ToneBadge tone={templateStatusTone(t.status)}>{STATUS_LABEL[t.status] ?? t.status}</ToneBadge>
                </TableCell>
                <TableCell className="max-w-48 truncate font-mono text-xs" title={t.metaTemplateId ?? t.contentSid ?? undefined}>
                  {t.metaTemplateId ?? t.contentSid ?? "—"}
                </TableCell>
                <TableCell className="max-w-60 text-xs text-muted-foreground">{t.rejectedReason ?? "—"}</TableCell>
                <TableCell className="text-xs">{t.quality ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-xs">{cairoTime(t.syncedAt)}</TableCell>
                <TableCell className="text-right">
                  <TemplatePreviewButton name={t.name} language={t.language} preview={t.preview} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function Fact({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="space-y-0.5 py-4">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-xl font-semibold tabular-nums">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

const pct = (c: WhatsAppUsageCounts) => {
  const p = deliveredPercent(c.delivered, c.attempted);
  return p === null ? "—" : `${p}%`;
};

function UsageCells({ c }: { c: WhatsAppUsageCounts }) {
  return (
    <>
      <TableCell className="text-right tabular-nums">{num(c.messages)}</TableCell>
      <TableCell className="text-right tabular-nums">{pct(c)}</TableCell>
      <TableCell className="text-right tabular-nums">{num(c.read)}</TableCell>
      <TableCell className="text-right tabular-nums">{num(c.failed)}</TableCell>
      <TableCell className="text-right tabular-nums">
        {formatMicrosUsd(c.costMicros)}
        {c.estimatedCostMessages > 0 && <span className="ml-1 text-xs text-muted-foreground">estimated</span>}
      </TableCell>
      <TableCell className="text-right tabular-nums">{formatMicrosUsd(c.providerFeeMicros)}</TableCell>
      <TableCell className="text-right tabular-nums">{formatMicrosUsd(totalCostMicros(c))}</TableCell>
      <TableCell className="text-right tabular-nums">{formatCentsUsd(c.revenueCents)}</TableCell>
      <TableCell className="text-right tabular-nums">{formatMicrosUsd(profitMicros(c.revenueCents, totalCostMicros(c)))}</TableCell>
      <TableCell className="text-right tabular-nums">
        {num(c.confirms)} / {num(c.cancels)}
      </TableCell>
    </>
  );
}

const USAGE_HEADS = ["Messages", "Delivered", "Read", "Failed", "Meta cost", "Twilio fee", "Total cost", "Revenue (USD)", "Profit (USD)", "Confirms / cancels"];

async function UsageTab({ days: daysRaw, provider: providerRaw }: { days?: string; provider?: string }) {
  const days = parseUsageDays(daysRaw);
  const provider = parseProviderFilter(providerRaw);
  const providerQuery = provider ? `&provider=${provider}` : "";
  const result = await loadWhatsAppUsage(days, provider);
  if (!result.data) return <LoadError error={result.error} />;
  const { perDay, topStores } = result.data;
  const total = sumUsage(perDay);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <div className="flex gap-2" role="group" aria-label="Range">
          {WHATSAPP_USAGE_DAYS.map((d) => (
            <Button key={d} asChild size="sm" variant={d === days ? "default" : "outline"}>
              <Link href={`/whatsapp?tab=usage&days=${d}${providerQuery}`}>{d} days</Link>
            </Button>
          ))}
        </div>
        <div className="flex gap-2" role="group" aria-label="Provider">
          <Button asChild size="sm" variant={provider ? "outline" : "default"}>
            <Link href={`/whatsapp?tab=usage&days=${days}`}>All providers</Link>
          </Button>
          {WHATSAPP_PROVIDERS.map((p) => (
            <Button key={p} asChild size="sm" variant={p === provider ? "default" : "outline"}>
              <Link href={`/whatsapp?tab=usage&days=${days}&provider=${p}`}>{PROVIDER_LABELS[p]}</Link>
            </Button>
          ))}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        <Fact label="Messages" value={num(total.messages)} />
        <Fact label="Delivered" value={pct(total)} hint={`${num(total.delivered)} of ${num(total.attempted)} sent`} />
        <Fact
          label="Meta cost"
          value={formatMicrosUsd(total.costMicros)}
          hint={total.estimatedCostMessages > 0 ? "Estimated on Twilio messages" : undefined}
        />
        <Fact label="Twilio fee" value={formatMicrosUsd(total.providerFeeMicros)} />
        <Fact label="Total cost" value={formatMicrosUsd(totalCostMicros(total))} />
        <Fact label="Revenue (USD, old prices)" value={formatCentsUsd(total.revenueCents)} hint="Messages are charged in EGP now (the wallet ledger); this adds only prices saved in USD before the EGP switch" />
        <Fact label="Profit (USD)" value={formatMicrosUsd(profitMicros(total.revenueCents, totalCostMicros(total)))} />
        <Fact label="Confirms / cancels" value={`${num(total.confirms)} / ${num(total.cancels)}`} hint="By WhatsApp button" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Per day (Cairo)</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {perDay.length === 0 ? (
            <p className="text-sm text-muted-foreground">No messages in this range.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Day</TableHead>
                  {USAGE_HEADS.map((h) => (
                    <TableHead key={h} className="text-right">
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {perDay.map((d) => (
                  <TableRow key={d.day}>
                    <TableCell className="whitespace-nowrap">{d.day}</TableCell>
                    <UsageCells c={d} />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Top stores</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {topStores.length === 0 ? (
            <p className="text-sm text-muted-foreground">No store messages in this range.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Store</TableHead>
                  {USAGE_HEADS.map((h) => (
                    <TableHead key={h} className="text-right">
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {topStores.map((s) => (
                  <TableRow key={s.storeId}>
                    <TableCell>
                      <Link href={`/stores/${s.storeId}`} className="hover:underline">
                        {s.storeName ?? s.storeId.slice(0, 8)}
                      </Link>
                    </TableCell>
                    <UsageCells c={s} />
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

async function FailedTab({ page, code }: { page?: string; code?: string }) {
  const result = await loadFailedWhatsAppMessages(page, code);
  if (!result.data) return <LoadError error={result.error} />;
  const { rows, total, pageSize, codes } = result.data;
  const current = result.data.page;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const codeParam = code && /^\d+$/.test(code) ? code : "";
  const href = (p: number, c = codeParam) => `/whatsapp?tab=failed${c ? `&code=${c}` : ""}${p > 1 ? `&page=${p}` : ""}`;
  return (
    <div className="space-y-4">
      {codes.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Error code">
          <Button asChild size="sm" variant={codeParam ? "outline" : "default"}>
            <Link href={href(1, "")}>All</Link>
          </Button>
          {codes
            .filter((c) => c.code !== null)
            .map((c) => (
              <Button key={c.code} asChild size="sm" variant={String(c.code) === codeParam ? "default" : "outline"}>
                <Link href={href(1, String(c.code))}>
                  {c.code} · {num(c.count)}
                </Link>
              </Button>
            ))}
        </div>
      )}
      {rows.length === 0 ? (
        <Message>No failed messages.</Message>
      ) : (
        <FailedMessagesTable key={`${current}:${codeParam}`} rows={rows} />
      )}
      {pages > 1 && (
        <nav className="flex items-center justify-between gap-3 text-sm" aria-label="Pages">
          <span className="text-muted-foreground tabular-nums">
            Page {current} of {pages} · {num(total)} rows
          </span>
          <div className="flex gap-2">
            <Button asChild={current > 1} variant="outline" size="sm" disabled={current <= 1}>
              {current > 1 ? <Link href={href(current - 1)}>Previous</Link> : <span>Previous</span>}
            </Button>
            <Button asChild={current < pages} variant="outline" size="sm" disabled={current >= pages}>
              {current < pages ? <Link href={href(current + 1)}>Next</Link> : <span>Next</span>}
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}

/** Admin › WhatsApp › Messages to sellers (ROADMAP.md F-138d): read-only; Failed messages retries them. */
async function SellersTab({ page, status: statusRaw }: { page?: string; status?: string }) {
  const status = parseWhatsAppMessageStatus(statusRaw);
  const result = await loadSellerWhatsAppMessages(page, status);
  if (!result.data) return <LoadError error={result.error} />;
  const { rows, total, pageSize, statusCounts } = result.data;
  const current = result.data.page;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const all = Object.values(statusCounts).reduce((sum, n) => sum + (n ?? 0), 0);
  const href = (p: number, s: string | null = status) =>
    `/whatsapp?tab=sellers${s ? `&status=${s}` : ""}${p > 1 ? `&page=${p}` : ""}`;
  return (
    <div className="space-y-4">
      <p className="max-w-3xl text-sm text-muted-foreground">
        WhatsApp messages sent to sellers, such as &quot;your store is offline, top up your wallet&quot;. Failed ones can be retried in
        Failed messages.
      </p>
      {all > 0 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
          <Button asChild size="sm" variant={status ? "outline" : "default"}>
            <Link href={href(1, null)}>All · {num(all)}</Link>
          </Button>
          {WHATSAPP_MESSAGE_STATUSES.filter((s) => (statusCounts[s] ?? 0) > 0).map((s) => (
            <Button key={s} asChild size="sm" variant={s === status ? "default" : "outline"}>
              <Link href={href(1, s)}>
                {MESSAGE_STATUS_LABELS[s] ?? s} · {num(statusCounts[s] ?? 0)}
              </Link>
            </Button>
          ))}
        </div>
      )}
      {rows.length === 0 ? (
        <Message>No messages to sellers yet.</Message>
      ) : (
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Seller</TableHead>
                <TableHead>Store</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Queued</TableHead>
                <TableHead>Sent</TableHead>
                <TableHead>Delivered</TableHead>
                <TableHead>Read</TableHead>
                <TableHead>Error</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="max-w-56">
                    <Link href={`/sellers/${m.sellerId}`} className="block truncate hover:underline">
                      {m.sellerName ?? m.sellerId.slice(0, 8)}
                    </Link>
                    {m.sellerEmail && <span className="block truncate text-xs text-muted-foreground">{m.sellerEmail}</span>}
                  </TableCell>
                  <TableCell className="max-w-48 truncate" title={m.storeName ?? undefined}>
                    {m.storeName ?? "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{EVENT_LABELS[m.event] ?? m.event}</TableCell>
                  <TableCell className="whitespace-nowrap font-mono text-xs" dir="ltr">
                    {m.maskedPhone || "—"}
                  </TableCell>
                  <TableCell>
                    <ToneBadge tone={messageStatusTone(m.status)}>{MESSAGE_STATUS_LABELS[m.status] ?? m.status}</ToneBadge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{cairoTime(m.createdAt)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{cairoTime(m.sentAt)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{cairoTime(m.deliveredAt)}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs">{cairoTime(m.readAt)}</TableCell>
                  <TableCell className="max-w-60 text-xs text-muted-foreground">
                    {m.status === "failed" && (m.errorCode !== null || m.errorTitle)
                      ? [m.errorCode, m.errorTitle].filter((v) => v !== null && v !== "").join(" · ")
                      : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {pages > 1 && (
        <nav className="flex items-center justify-between gap-3 text-sm" aria-label="Pages">
          <span className="text-muted-foreground tabular-nums">
            Page {current} of {pages} · {num(total)} rows
          </span>
          <div className="flex gap-2">
            <Button asChild={current > 1} variant="outline" size="sm" disabled={current <= 1}>
              {current > 1 ? <Link href={href(current - 1)}>Previous</Link> : <span>Previous</span>}
            </Button>
            <Button asChild={current < pages} variant="outline" size="sm" disabled={current >= pages}>
              {current < pages ? <Link href={href(current + 1)}>Next</Link> : <span>Next</span>}
            </Button>
          </div>
        </nav>
      )}
    </div>
  );
}
