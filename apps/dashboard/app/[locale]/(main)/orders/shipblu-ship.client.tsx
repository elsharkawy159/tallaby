"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, ChevronDown, CircleAlert, Copy, History, LoaderCircle, PackageCheck, Printer, RotateCw, Truck, XCircle } from "lucide-react";

import { SHIPBLU_PACKAGE_SIZES, type ShipbluPackageSize } from "@workspace/lib/integrations";
import { canCancelShipbluState, isShipbluState } from "@workspace/lib/shipping/shipblu";
import type { ShipbluPlaceOption, ShipbluShipPreview, ShipbluTimelineEvent } from "@workspace/lib/shipping/shipblu-ship";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { ConfirmActionDialog } from "@/components/layout/confirm-action-dialog.client";
import { Field, IconButton, Modal, NativeSelect, Note, Segmented, SellerButton, Tag } from "@/components/seller-ui";
import { useTransition } from "@/hooks/use-transition";
import { useRouter } from "@/i18n/navigation";
import { useCan } from "@/lib/auth/can.client";
import { formatDateTime, formatMoney } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import type { SellerOrderRow } from "./orders.types";
import { PhoneText } from "./orders-ui";
import {
  cancelShipmentWithShipblu,
  loadShipbluPlaces,
  loadShipbluTimeline,
  previewShipWithShipblu,
  requestPickupWithShipblu,
  shipWithShipblu,
} from "./shipblu-ship.server";

const SHIPBLU_BUTTON = "bg-[#1D4ED8] text-white hover:bg-[#1e40af]";

/** Whether the order can still go to ShipBlu (F-210). */
export function canShipWithShipblu(order: Pick<SellerOrderRow, "shipbluConnected" | "flow" | "shipblu" | "bosta">): boolean {
  return (
    Boolean(order.shipbluConnected) &&
    !order.flow.readOnly &&
    !order.flow.carrierManaged &&
    !order.shipblu?.trackingNumber &&
    !order.bosta?.creating &&
    (order.flow.stage === "new" || order.flow.stage === "to_ship")
  );
}

function useStateLabel() {
  const t = useTranslations("orders.shipblu.states");
  return (state: string | null) => (isShipbluState(state) ? t(state) : t("unknown"));
}

function useErrorText() {
  const t = useTranslations("orders.shipblu.errors");
  return (error: string, message?: string) => {
    if (error.startsWith("state_")) return t("attention");
    const key = t.has(error) ? error : "unknown";
    return message && ["unknown", "rejected", "exception"].includes(key) ? `${t(key)} (${message})` : t(key);
  };
}

/** "<reason>: <ShipBlu's message>", as saved on the shipment. */
function splitError(saved: string): [string, string | undefined] {
  const [reason = "", ...rest] = saved.split(":");
  return [reason, rest.join(":").trim() || undefined];
}

/** A small ShipBlu pill for order cards and table rows. */
export function ShipbluChip({ order }: { order: SellerOrderRow }) {
  const t = useTranslations("orders.shipblu");
  const stateLabel = useStateLabel();
  const { shipblu } = order;
  if (!shipblu) return null;
  const label = shipblu.needsAttention
    ? t("chipAttention")
    : shipblu.creating
      ? t("creating")
      : shipblu.trackingNumber
        ? stateLabel(shipblu.state)
        : t("chipNotSent");
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-full px-[9px] py-0.5 text-[11px] font-bold",
        shipblu.needsAttention ? "bg-destructive-soft text-destructive" : "bg-[#1D4ED8]/10 text-[#1e40af] dark:text-[#93b4ff]",
      )}
    >
      <Truck className="size-3 shrink-0" aria-hidden />
      <span className="truncate">
        {t("name")}: {label}
      </span>
    </span>
  );
}

export function ShipWithShipbluButton({ order, className }: { order: SellerOrderRow; className?: string }) {
  const t = useTranslations("orders.shipblu");
  const [open, setOpen] = useState(false);
  const canManage = useCan()("orders.manage");
  if (!canManage || !canShipWithShipblu(order) || !order.storeId) return null;
  const retry = Boolean(order.shipblu?.lastError);
  return (
    <>
      <SellerButton variant="solid" size="sm" className={cn(SHIPBLU_BUTTON, className)} onClick={() => setOpen(true)}>
        {retry ? <RotateCw aria-hidden /> : <Truck aria-hidden />}
        {t(retry ? "retry" : "ship")}
      </SellerButton>
      {open && <ShipDialog order={order} storeId={order.storeId} onClose={() => setOpen(false)} />}
    </>
  );
}

type Places = { cities: ShipbluPlaceOption[]; zones: ShipbluPlaceOption[] };
const NONE = { governorateId: null, cityId: null, zoneId: null } as ShipbluShipPreview["picked"];

function ShipDialog({ order, storeId, onClose }: { order: SellerOrderRow; storeId: string; onClose: () => void }) {
  const t = useTranslations("orders.shipblu");
  const errorText = useErrorText();
  const locale = useLocale();
  const router = useRouter();
  const [preview, setPreview] = useState<ShipbluShipPreview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [places, setPlaces] = useState<Places>({ cities: [], zones: [] });
  const [picked, setPicked] = useState(NONE);
  const [loading, setLoading] = useState<"cities" | "zones" | null>(null);
  const [size, setSize] = useState<ShipbluPackageSize>(1);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  /** The last list asked for: an older answer that lands late is dropped. */
  const request = useRef(0);

  useEffect(() => {
    let closed = false;
    previewShipWithShipblu(storeId, order.id).then((result) => {
      if (closed) return;
      if (!result.success) {
        setLoadError(errorText(result.error, result.message));
        return;
      }
      setPreview(result.data);
      setPlaces({ cities: result.data.cities, zones: result.data.zones });
      setPicked(result.data.picked);
      setSize(result.data.size);
    });
    return () => {
      closed = true;
    };
    // Loaded once per opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, order.id]);

  const load = async (level: "cities" | "zones", parentId: number | null) => {
    const mine = ++request.current;
    setPlaces((now) => (level === "cities" ? { cities: [], zones: [] } : { ...now, zones: [] }));
    setError(null);
    if (!parentId) {
      setLoading(null);
      return;
    }
    setLoading(level);
    const result = await loadShipbluPlaces(storeId, level, parentId);
    if (mine !== request.current) return;
    setLoading(null);
    if (result.success) setPlaces((now) => ({ ...now, [level]: result.data }));
    else setError(errorText(result.error, result.message));
  };

  const pickGovernorate = (id: number | null) => {
    setPicked({ governorateId: id, cityId: null, zoneId: null });
    void load("cities", id);
  };
  const pickCity = (id: number | null) => {
    setPicked((now) => ({ ...now, cityId: id, zoneId: null }));
    void load("zones", id);
  };

  const send = () =>
    startTransition(async () => {
      setError(null);
      const result = await shipWithShipblu(storeId, order.id, { zoneId: picked.zoneId, size });
      router.refresh();
      if (!result.success) {
        setError(errorText(result.error, result.message));
        return;
      }
      const done = { number: order.orderNumber, tracking: result.data.trackingNumber };
      if (result.data.pickup || !preview?.requestPickup) toast.success(t("shipped", done));
      else toast.warning(t("shippedNoPickup", done));
      onClose();
    });

  const selects = preview
    ? ([
        { name: "governorate", value: picked.governorateId, list: preview.governorates, onPick: pickGovernorate, off: false },
        { name: "city", value: picked.cityId, list: places.cities, onPick: pickCity, off: !picked.governorateId || loading === "cities" },
        {
          name: "zone",
          value: picked.zoneId,
          list: places.zones,
          onPick: (id: number | null) => setPicked((now) => ({ ...now, zoneId: id })),
          off: !picked.cityId || loading !== null,
        },
      ] as const)
    : [];

  return (
    <Modal
      open
      onOpenChange={(next) => !next && !pending && onClose()}
      width={512}
      className="max-h-[90dvh] overflow-y-auto"
      title={t("dialogTitle", { number: order.orderNumber })}
      description={t("dialogDescription")}
      footer={
        <>
          <SellerButton variant="outline" onClick={onClose} disabled={pending}>
            {t("back")}
          </SellerButton>
          <SellerButton variant="solid" className={SHIPBLU_BUTTON} disabled={!preview || Boolean(preview.blocker) || !picked.zoneId || pending} onClick={send}>
            {pending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Truck aria-hidden />}
            {t(pending ? "sending" : "send")}
          </SellerButton>
        </>
      }
    >
      {loadError ? (
        <Note tone="danger">{loadError}</Note>
      ) : !preview ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
          <Skeleton className="h-14 rounded-2xl" />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {preview.blocker && (
            <Note tone="amber" icon={CircleAlert}>
              {errorText(preview.blocker)}
            </Note>
          )}
          {preview.lastError && !error && (
            <Note tone="danger" icon={CircleAlert}>
              {t("lastAttempt")} {errorText(...splitError(preview.lastError))}
            </Note>
          )}

          <div className="rounded-2xl border border-(--s-line) p-3.5 text-[13px]">
            <p className="break-words font-bold text-(--s-text)">{preview.receiver.name || "—"}</p>
            {preview.receiver.phone && (
              <p className="text-(--s-muted)">
                <PhoneText phone={preview.receiver.phone} />
              </p>
            )}
            {preview.address && (
              <p className="mt-1 break-words text-(--s-muted)" dir="auto">
                {preview.address}
              </p>
            )}
          </div>

          {!preview.blocker && (
            <fieldset className="flex min-w-0 flex-col gap-3" disabled={pending}>
              <legend className="mb-2 text-[13px] font-bold text-(--s-text)">{t("areaTitle")}</legend>
              {selects.map(({ name, value, list, onPick, off }) => (
                <Field key={name} label={t(`fields.${name}`)} htmlFor={`shipblu-${name}`}>
                  <NativeSelect
                    id={`shipblu-${name}`}
                    value={value ?? ""}
                    disabled={off}
                    onChange={(event) => onPick(event.target.value ? Number(event.target.value) : null)}
                  >
                    <option value="">{t("choose")}</option>
                    {list.map((place) => (
                      <option key={place.id} value={place.id}>
                        {place.label}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
              ))}
            </fieldset>
          )}

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-(--s-line) p-3.5 text-[13px]">
            <span className="text-(--s-subtle)">{t("cod")}</span>
            <b className="font-montserrat text-(--s-ink) tabular-nums" dir="auto">
              {preview.cod === 0 ? t("prepaid") : formatMoney(preview.cod, locale)}
            </b>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-(--s-text)">{t("size")}</span>
            <Segmented<`${ShipbluPackageSize}`>
              value={`${size}`}
              onChange={(value) => setSize(Number(value) as ShipbluPackageSize)}
              label={t("size")}
              options={SHIPBLU_PACKAGE_SIZES.map((value) => ({ value: `${value}` as const, label: t(`sizes.${value}`) }))}
            />
          </div>

          <p className="text-xs text-(--s-subtle)">{t(preview.requestPickup ? "pickupAsked" : "pickupLater")}</p>
          {error && <Note tone="danger">{error}</Note>}
        </div>
      )}
    </Modal>
  );
}

/** The ShipBlu box in the order panel: number, status and what needs the seller. */
export function ShipbluDeliveryCard({ order }: { order: SellerOrderRow }) {
  const t = useTranslations("orders.shipblu");
  const errorText = useErrorText();
  const stateLabel = useStateLabel();
  const router = useRouter();
  const locale = useLocale();
  const canManage = useCan()("orders.manage");
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<ShipbluTimelineEvent[] | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [pending, startTransition] = useTransition();
  const { shipblu, storeId } = order;
  const creating = Boolean(shipblu?.creating);

  // A create call is in flight: look again shortly.
  useEffect(() => {
    if (!creating) return;
    const timer = setTimeout(() => router.refresh(), 3000);
    return () => clearTimeout(timer);
  }, [creating, router]);

  if (!shipblu || !storeId) return null;
  const { trackingNumber } = shipblu;

  const act = (action: typeof cancelShipmentWithShipblu, done: string) =>
    startTransition(async () => {
      const result = await action(storeId, order.id);
      setConfirmCancel(false);
      if (result.success) toast.success(done);
      else toast.error(errorText(result.error, result.message));
      router.refresh();
    });

  const toggleHistory = () => {
    setHistoryOpen(!historyOpen);
    if (!historyOpen) void loadShipbluTimeline(storeId, order.id).then((result) => setHistory(result.success ? result.data : []));
  };

  const copy = async () => {
    if (!trackingNumber) return;
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked: the number is on screen to copy by hand.
    }
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-(--s-line) p-3.5 text-[13px]">
      <div className="flex items-center gap-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#1D4ED8] text-white">
          <Truck className="size-4" aria-hidden />
        </span>
        <p className="font-bold text-(--s-ink)">{t("cardTitle")}</p>
        {trackingNumber && <Tag className="ms-auto whitespace-normal">{stateLabel(shipblu.state)}</Tag>}
      </div>
      {creating ? (
        <p className="flex items-center gap-2 text-(--s-muted)">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          {t("creating")}
        </p>
      ) : trackingNumber ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-(--s-subtle)">{t("tracking")}</span>
          <bdi className="break-all font-montserrat font-semibold text-(--s-text)" dir="ltr">
            {trackingNumber}
          </bdi>
          <IconButton onClick={copy} aria-label={t("copy")}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          </IconButton>
        </div>
      ) : null}
      {shipblu.needsAttention && shipblu.lastError && (
        <Note tone="danger" icon={CircleAlert}>
          {errorText(...splitError(shipblu.lastError))}
        </Note>
      )}
      {trackingNumber && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-(--s-line-soft) pt-3">
          {canManage && shipblu.state === "created" && (
            <SellerButton variant="solid" size="xs" className={SHIPBLU_BUTTON} disabled={pending} onClick={() => act(requestPickupWithShipblu, t("pickupDone"))}>
              <PackageCheck aria-hidden />
              {t("requestPickup")}
            </SellerButton>
          )}
          <SellerButton asChild variant="outline" size="xs">
            <a href={`/api/shipblu/labels?${new URLSearchParams({ storeId, orders: order.id })}`} target="_blank" rel="noopener noreferrer">
              <Printer aria-hidden />
              {t("print")}
            </a>
          </SellerButton>
          <SellerButton variant="mini" size="xs" aria-expanded={historyOpen} onClick={toggleHistory}>
            <History aria-hidden />
            {t("history")}
            <ChevronDown className={cn("transition-transform", historyOpen && "rotate-180")} aria-hidden />
          </SellerButton>
          {canManage && canCancelShipbluState(shipblu.state) && (
            <SellerButton
              variant="mini"
              size="xs"
              className="ms-auto border-destructive/40 text-destructive [&_svg]:text-destructive"
              disabled={pending}
              onClick={() => setConfirmCancel(true)}
            >
              <XCircle aria-hidden />
              {t("cancel")}
            </SellerButton>
          )}
        </div>
      )}
      {historyOpen && (
        <ol className="flex flex-col gap-2 border-t border-(--s-line-soft) pt-3 text-xs">
          {history === null ? (
            <li>
              <LoaderCircle className="size-3.5 animate-spin text-(--s-subtle)" aria-hidden />
            </li>
          ) : history.length === 0 ? (
            <li className="text-(--s-subtle)">{t("historyEmpty")}</li>
          ) : (
            [...history].reverse().map((event) => (
              <li key={`${event.state}-${event.occurredAt}`} className="flex gap-2.5">
                <span className="mt-1 size-2 shrink-0 rounded-full bg-[#1D4ED8]" aria-hidden />
                <div className="min-w-0">
                  <p className="font-semibold text-(--s-text)">{stateLabel(event.state)}</p>
                  {event.reason && (
                    <p className="text-(--s-subtle)" dir="auto">
                      {event.reason}
                    </p>
                  )}
                  <p className="text-(--s-subtle)">{formatDateTime(event.occurredAt, locale)}</p>
                </div>
              </li>
            ))
          )}
        </ol>
      )}
      <ConfirmActionDialog
        open={confirmCancel}
        onOpenChange={(open) => !open && !pending && setConfirmCancel(false)}
        title={t("cancelTitle", { number: order.orderNumber })}
        description={t("cancelDescription")}
        confirmLabel={t("cancel")}
        cancelLabel={t("back")}
        destructive
        pending={pending}
        onConfirm={() => act(cancelShipmentWithShipblu, t("cancelled", { number: order.orderNumber }))}
      />
    </div>
  );
}
