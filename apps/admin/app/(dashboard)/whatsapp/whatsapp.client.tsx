"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { LoaderCircle } from "lucide-react";
import {
  WHATSAPP_EVENTS,
  WHATSAPP_PROVIDERS,
  WHATSAPP_RATE_CATEGORIES,
  type WhatsAppAdminSettings,
  type WhatsAppProvider,
  type WhatsAppRateCategory,
} from "@workspace/lib/whatsapp/admin";
import { orderStatusPackPiastres } from "@workspace/lib/order-messages";
import type { WhatsAppFailedList, WhatsAppFailedMessage } from "@workspace/lib/whatsapp/admin/server";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Button } from "@workspace/ui/components/button";
import { Checkbox } from "@workspace/ui/components/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@workspace/ui/components/dialog";
import { Input } from "@workspace/ui/components/input";
import { Label } from "@workspace/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@workspace/ui/components/radio-group";
import { Switch } from "@workspace/ui/components/switch";
import {
  ConfirmAction,
  DataTable,
  Panel,
  PanelBody,
  PanelHeader,
  SaveBar,
  SettingRow,
  StatusBadge,
  date,
  money,
  number,
  time,
} from "@/components/admin-ui";
import { getSelectColumn } from "../_components/data-table/data-table-select-column";
import { storeHref } from "../_components/entity/entity-href.lib";
import {
  retryWhatsAppMessagesAction,
  submitWhatsAppTemplatesAction,
  syncWhatsAppTemplatesAction,
  updateWhatsAppSettingsAction,
} from "./whatsapp.server";
import { EVENT_LABELS, PROVIDER_LABELS, RATE_LABELS, microsToUsd, settingsImpact, usdToMicros } from "./whatsapp.lib";

// ── Settings ─────────────────────────────────────────────────────────────

/** A price per message, typed and read in dollars; what is stored stays in millionths of a dollar. */
function PriceField({ id, label, value, onChange, hint }: { id: string; label: string; value: string; onChange: (value: string) => void; hint?: string }) {
  const micros = usdToMicros(value);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden>
          $
        </span>
        <Input id={id} inputMode="decimal" className="pl-7 tabular-nums" value={value} aria-invalid={micros === null} onChange={(event) => onChange(event.target.value)} />
      </div>
      <p className={micros === null ? "text-xs text-destructive-foreground" : "text-xs text-muted-foreground tabular-nums"}>
        {micros === null ? "From 0 to 1 dollar, up to 6 decimals" : `Saved as ${number(micros)} millionths of a dollar`}
      </p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** The global switch, stores' default, per-event switches and prices. The seller price is fixed at Free (D3). */
export function WhatsAppSettingsForm({ initial, lastChange }: { initial: WhatsAppAdminSettings; lastChange: ReactNode }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [storesDefaultOn, setStoresDefaultOn] = useState(initial.storesDefaultOn);
  const [events, setEvents] = useState<readonly string[]>(initial.eventsEnabled);
  const [rates, setRates] = useState<Record<WhatsAppRateCategory, string>>(
    () =>
      Object.fromEntries(WHATSAPP_RATE_CATEGORIES.map((key) => [key, microsToUsd(initial.metaRateMicros[key])])) as Record<
        WhatsAppRateCategory,
        string
      >,
  );
  const [provider, setProvider] = useState<WhatsAppProvider>(initial.provider);
  const [twilioFee, setTwilioFee] = useState(microsToUsd(initial.twilioFeeMicros));

  const valid = [...Object.values(rates), twilioFee].every((price) => usdToMicros(price) !== null);
  const next: WhatsAppAdminSettings = {
    enabled,
    storesDefaultOn,
    // Free only: charging sellers needs owner approval (docs/whatsapp.md D3).
    sellerPriceUsdCents: 0,
    metaRateMicros: Object.fromEntries(WHATSAPP_RATE_CATEGORIES.map((key) => [key, usdToMicros(rates[key]) ?? 0])) as Record<
      WhatsAppRateCategory,
      number
    >,
    eventsEnabled: WHATSAPP_EVENTS.filter((event) => events.includes(event)),
    provider,
    twilioFeeMicros: usdToMicros(twilioFee) ?? 0,
  };
  const impact = settingsImpact(initial, next);
  const dirty =
    !valid ||
    impact.length > 0 ||
    next.twilioFeeMicros !== initial.twilioFeeMicros ||
    WHATSAPP_RATE_CATEGORIES.some((key) => next.metaRateMicros[key] !== initial.metaRateMicros[key]);

  const toggleEvent = (event: string, on: boolean) =>
    setEvents((current) => (on ? [...current.filter((item) => item !== event), event] : current.filter((item) => item !== event)));

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Panel>
        <PanelHeader title="Sending" description="Whether order messages go out, and which ones." />
        <PanelBody className="gap-3">
          <SettingRow
            htmlFor="wa-enabled"
            title="WhatsApp is on"
            description="Off: nobody gets a WhatsApp message. On: every store that uses it sends the free order confirmation, unless the shopper replied STOP or the seller stopped messages to them. Tallaby pays for each message. It turns on only when every setting in Connection is there."
          >
            <Switch id="wa-enabled" checked={enabled} onCheckedChange={setEnabled} />
          </SettingRow>
          <SettingRow htmlFor="wa-default" title="On by default for stores" description="For stores whose seller never changed their WhatsApp setting.">
            <Switch id="wa-default" checked={storesDefaultOn} onCheckedChange={setStoresDefaultOn} />
          </SettingRow>
          <fieldset className="rounded-xl border p-4">
            <legend className="sr-only">Messages stores can send</legend>
            <p className="text-sm leading-none font-medium" aria-hidden>
              Messages stores can send
            </p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {WHATSAPP_EVENTS.map((event) => (
                <label key={event} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={events.includes(event)} onCheckedChange={(value) => toggleEvent(event, value === true)} />
                  {EVENT_LABELS[event] ?? event}
                </label>
              ))}
            </div>
          </fieldset>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader
          title="Provider"
          description="The company every new message goes through. It needs its own settings complete first (see Connection). Messages already waiting keep theirs."
        />
        <PanelBody>
          <RadioGroup value={provider} onValueChange={(value) => setProvider(value as WhatsAppProvider)} className="gap-2.5" aria-label="Provider">
            {WHATSAPP_PROVIDERS.map((item) => (
              <label key={item} htmlFor={`wa-provider-${item}`} className="flex items-center gap-2 text-sm">
                <RadioGroupItem id={`wa-provider-${item}`} value={item} />
                {PROVIDER_LABELS[item]}
              </label>
            ))}
          </RadioGroup>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="What a message costs Tallaby" description="Used for the cost figures in Usage. Check them against Meta's price list for Egypt." />
        <PanelBody className="gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {WHATSAPP_RATE_CATEGORIES.map((key) => (
              <PriceField
                key={key}
                id={`wa-rate-${key}`}
                label={`Meta: ${RATE_LABELS[key]?.toLowerCase()} message`}
                value={rates[key]}
                onChange={(value) => setRates((current) => ({ ...current, [key]: value }))}
              />
            ))}
            <PriceField
              id="wa-twilio-fee"
              label="Twilio fee per message"
              value={twilioFee}
              onChange={setTwilioFee}
              hint="Twilio's own charge on top of Meta's price, counted on Twilio messages."
            />
          </div>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title="What sellers pay" description="The order confirmation is free. The order status messages are off until the seller turns them on." />
        <PanelBody>
          <p className="text-sm">
            <b className="font-semibold tabular-nums">{money(orderStatusPackPiastres("whatsapp") / 100)}</b> per order for the status messages. The price is
            set in code, not here.
          </p>
        </PanelBody>
      </Panel>

      <SaveBar dirty={dirty} note={lastChange} className="rounded-[14px] border shadow-sm">
        <ConfirmAction
          label="Save settings"
          variant="default"
          size="default"
          disabled={!dirty || !valid}
          confirm={impact.length > 0}
          title={next.enabled === initial.enabled ? "Change WhatsApp for all stores?" : next.enabled ? "Turn WhatsApp on for all stores?" : "Turn WhatsApp off for all stores?"}
          description={impact.join(" ")}
          confirmLabel="Save"
          payload={{ ...next }}
          reasonRequired={false}
          action={updateWhatsAppSettingsAction}
        />
      </SaveBar>
    </div>
  );
}

// ── Templates ────────────────────────────────────────────────────────────

/** "Submit to Meta" and "Sync statuses": both run in the backend, which holds the token. */
export function TemplateActions({ provider }: { provider: WhatsAppProvider }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [running, setRunning] = useState<"submit" | "sync" | null>(null);
  const run = (kind: "submit" | "sync") =>
    startTransition(async () => {
      setRunning(kind);
      const result = kind === "submit" ? await submitWhatsAppTemplatesAction() : await syncWhatsAppTemplatesAction();
      setRunning(null);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" onClick={() => run("sync")} disabled={pending}>
        {running === "sync" && <LoaderCircle className="animate-spin" aria-hidden />}
        Sync statuses
      </Button>
      <Button size="sm" onClick={() => run("submit")} disabled={pending}>
        {running === "submit" && <LoaderCircle className="animate-spin" aria-hidden />}
        Submit to {PROVIDER_LABELS[provider].split(" ")[0]}
      </Button>
    </div>
  );
}

export function TemplatePreviewButton({ name, language, preview }: { name: string; language: string; preview: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          Preview
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-mono text-sm break-all">
            {name} · {language}
          </DialogTitle>
          <DialogDescription>With Meta&apos;s review sample values.</DialogDescription>
        </DialogHeader>
        <pre
          dir={language === "ar" ? "rtl" : "ltr"}
          className="max-h-[60vh] overflow-auto rounded-md bg-muted p-3 font-sans text-sm whitespace-pre-wrap"
        >
          {preview}
        </pre>
      </DialogContent>
    </Dialog>
  );
}

// ── Failed messages ──────────────────────────────────────────────────────

/** Failed and unknown messages with Retry per row and Retry selected; unknown rows ask first (possible duplicate). */
export function FailedMessagesTable({ data }: { data: WhatsAppFailedList }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState<{ ids: string[]; done?: () => void } | null>(null);
  const [pending, startTransition] = useTransition();

  const send = (ids: string[], confirmUnknown: boolean, done?: () => void) =>
    startTransition(async () => {
      const result = await retryWhatsAppMessagesAction({ ids, confirmUnknown });
      setConfirm(null);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      done?.();
      router.refresh();
    });

  const retry = (rows: WhatsAppFailedMessage[], done?: () => void) => {
    const ids = rows.map((row) => row.id);
    if (rows.some((row) => row.status === "unknown")) setConfirm({ ids, done });
    else send(ids, false, done);
  };

  const columns: ColumnDef<WhatsAppFailedMessage>[] = [
    getSelectColumn<WhatsAppFailedMessage>(),
    {
      id: "error",
      header: "Error",
      cell: ({ row: { original: row } }) => (
        <div className="max-w-72">
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="message" status={row.status} />
            {row.errorCode !== null && <span className="font-mono text-xs">{row.errorCode}</span>}
          </span>
          {(row.status === "skipped" || row.errorTitle) && (
            <p className="mt-1 truncate text-xs text-muted-foreground" title={row.errorTitle ?? undefined}>
              {row.status === "skipped" ? "The provider was not configured" : row.errorTitle}
            </p>
          )}
        </div>
      ),
    },
    { id: "provider", header: "Provider", cell: ({ row }) => PROVIDER_LABELS[row.original.provider] },
    {
      id: "store",
      header: "Store",
      cell: ({ row: { original: row } }) =>
        row.storeId && row.storeName ? (
          <Link href={storeHref(row.storeId)} title={row.storeName} className="block max-w-48 truncate hover:underline">
            {row.storeName}
          </Link>
        ) : (
          (row.storeName ?? "—")
        ),
    },
    { id: "event", header: "Message", cell: ({ row }) => EVENT_LABELS[row.original.event] ?? row.original.event },
    {
      id: "phone",
      header: "Phone",
      cell: ({ row }) => (
        <span className="font-mono text-xs whitespace-nowrap" dir="ltr">
          {row.original.maskedPhone || "—"}
        </span>
      ),
    },
    {
      id: "time",
      header: "Time",
      cell: ({ row }) => {
        const at = row.original.failedAt ?? row.original.createdAt;
        return (
          <span className="block whitespace-nowrap">
            {date(at)}
            <span className="block text-xs text-muted-foreground">{time(at)}</span>
          </span>
        );
      },
    },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      meta: { align: "end", sticky: true },
      cell: ({ row }) => (
        <Button variant="outline" size="sm" disabled={pending} onClick={() => retry([row.original])}>
          Retry
        </Button>
      ),
    },
  ];

  return (
    <>
      <DataTable
        columns={columns}
        data={data.rows}
        getRowId={(row) => row.id}
        emptyMessage="No failed messages."
        filterableColumns={[
          {
            id: "code",
            title: "Error code",
            type: "select",
            options: data.codes.flatMap(({ code, count }) => (code === null ? [] : [{ value: String(code), label: `${code} · ${number(count)}` }])),
          },
        ]}
        serverSide={{ rowCount: data.total, defaultPageSize: data.pageSize }}
        pageSizeOptions={[data.pageSize]}
        bulkActions={(rows, clear) => (
          <Button size="sm" onClick={() => retry(rows, clear)} disabled={pending}>
            {pending && <LoaderCircle className="animate-spin" aria-hidden />}
            Retry selected
          </Button>
        )}
      />

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retry messages with an unknown result?</AlertDialogTitle>
            <AlertDialogDescription>
              The provider may already have delivered some of these. Retrying can send the shopper the same message twice.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={pending} onClick={() => confirm && send(confirm.ids, true, confirm.done)}>
              Retry anyway
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
