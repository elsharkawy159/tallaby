"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MapPin, Pencil, Plus, Trash2, Truck } from "lucide-react";

import {
  PICKUP_ADDRESS_MAX,
  PICKUP_NAME_MAX,
  PICKUP_NOTE_MAX,
  PICKUP_PLACES_MAX,
  normalizeFulfillmentInput,
  type PickupPlace,
  type StoreFulfillment,
} from "@workspace/lib/stores/fulfillment-options";
import { Field, IconButton, Modal, Row, Rows, SectionCard, SellerButton, TextAction, TextInput } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { newId } from "./new-id.lib";
import { SwitchRow } from "./switch-row";

/** How customers get their order: delivery, pickup from the shop's places, digital products. One is always on. */
export function CheckoutFulfillmentCard({
  storeId,
  value,
  disabled,
  onChange,
}: {
  storeId: string;
  value: StoreFulfillment;
  disabled: boolean;
  onChange: (next: StoreFulfillment) => void;
}) {
  const t = useTranslations("storeCheckoutSettings.fulfillment");
  const [editing, setEditing] = useState<PickupPlace | null>(null);
  const { delivery, digital, pickup } = value;
  const onCount = [delivery, digital, pickup.enabled].filter(Boolean).length;
  const isLast = (on: boolean) => on && onCount === 1;
  const update = (change: Partial<StoreFulfillment>) => onChange(normalizeFulfillmentInput({ ...value, ...change }));
  const addPlace = () => setEditing({ id: newId(), name: "", address: "", note: "" });

  const togglePickup = (enabled: boolean) => {
    // Pickup needs somewhere to collect from: saving the first place turns it on.
    if (enabled && pickup.places.length === 0) addPlace();
    else update({ pickup: { ...pickup, enabled } });
  };
  const savePlace = (place: PickupPlace) => {
    const known = pickup.places.some((p) => p.id === place.id);
    const places = known ? pickup.places.map((p) => (p.id === place.id ? place : p)) : [...pickup.places, place];
    update({ pickup: { enabled: pickup.enabled || !known, places } });
    setEditing(null);
  };

  return (
    <SectionCard id="fulfillment" icon={Truck} title={t("title")} description={t("description")}>
      <Rows>
        <SwitchRow
          title={t("delivery")}
          description={
            <>
              {t("deliveryHint")}{" "}
              <TextAction asChild className="inline text-xs">
                <Link href={`/stores/${storeId}/settings/delivery`}>{t("deliveryPrices")}</Link>
              </TextAction>
            </>
          }
          checked={delivery}
          disabled={disabled || isLast(delivery)}
          onChange={(on) => update({ delivery: on })}
        />
        <SwitchRow title={t("pickup")} description={t("pickupHint")} checked={pickup.enabled} disabled={disabled || isLast(pickup.enabled)} onChange={togglePickup} />
        {pickup.places.map((place) => (
          <Row
            key={place.id}
            start={<MapPin className="size-4 text-(--s-subtle)" aria-hidden />}
            end={
              <span className="flex shrink-0 gap-1">
                <IconButton disabled={disabled} aria-label={t("editPlace", { name: place.name })} onClick={() => setEditing(place)}>
                  <Pencil />
                </IconButton>
                <IconButton
                  disabled={disabled}
                  aria-label={t("removePlace", { name: place.name })}
                  onClick={() => update({ pickup: { ...pickup, places: pickup.places.filter((p) => p.id !== place.id) } })}
                >
                  <Trash2 />
                </IconButton>
              </span>
            }
            title={place.name}
            description={[place.address, place.note].filter(Boolean).join(" · ")}
          />
        ))}
        <SwitchRow title={t("digital")} description={t("digitalHint")} checked={digital} disabled={disabled || isLast(digital)} onChange={(on) => update({ digital: on })} />
      </Rows>

      {pickup.places.length > 0 && pickup.places.length < PICKUP_PLACES_MAX && (
        <SellerButton variant="outline" className="self-start" disabled={disabled} onClick={addPlace}>
          <Plus aria-hidden />
          {t("addPlace")}
        </SellerButton>
      )}
      {onCount === 1 && <p className="text-xs text-(--s-faint)">{t("oneNeeded")}</p>}

      {editing && <PickupPlaceModal key={editing.id} place={editing} onClose={() => setEditing(null)} onSave={savePlace} />}
    </SectionCard>
  );
}

function PickupPlaceModal({ place, onClose, onSave }: { place: PickupPlace; onClose: () => void; onSave: (place: PickupPlace) => void }) {
  const t = useTranslations("storeCheckoutSettings.fulfillment");
  const [draft, setDraft] = useState(place);
  const ready = Boolean(draft.name.trim() && draft.address.trim());
  const input = (key: "name" | "address" | "note", max: number) => (
    <TextInput
      id={`pickup-${key}`}
      value={draft[key]}
      maxLength={max}
      placeholder={t(`${key}Placeholder`)}
      onChange={(e) => setDraft((current) => ({ ...current, [key]: e.target.value }))}
    />
  );
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={place.name ? t("editTitle") : t("addPlace")}
      footer={
        <>
          <SellerButton disabled={!ready} onClick={() => onSave({ ...draft, name: draft.name.trim(), address: draft.address.trim(), note: draft.note.trim() })}>
            {t("done")}
          </SellerButton>
          <SellerButton variant="outline" onClick={onClose}>
            {t("cancel")}
          </SellerButton>
        </>
      }
    >
      <Field label={t("name")} htmlFor="pickup-name" required>
        {input("name", PICKUP_NAME_MAX)}
      </Field>
      <Field label={t("address")} htmlFor="pickup-address" required>
        {input("address", PICKUP_ADDRESS_MAX)}
      </Field>
      <Field label={t("note")} htmlFor="pickup-note" hint={t("optional")}>
        {input("note", PICKUP_NOTE_MAX)}
      </Field>
    </Modal>
  );
}
